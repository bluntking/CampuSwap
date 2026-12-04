// Captures the original Error per-request out-of-band so server.ts can recover the stack
// when h3 has already swallowed the throw into a generic 500 Response.

import { AsyncLocalStorage } from "node:async_hooks";
import { redactString, redactValue, safeRedactSerialize } from "./redact";

type RequestErrorBox = { last?: { error: unknown; at: number } | undefined };

const requestErrorStore = new AsyncLocalStorage<RequestErrorBox>();
const TTL_MS = 5_000;

export function runWithErrorCapture<T>(fn: () => T): T {
  return requestErrorStore.run({}, fn);
}

function record(error: unknown) {
  const box = requestErrorStore.getStore();
  if (box) {
    box.last = { error, at: Date.now() };
  }
}

// h3's HTTPError serializes to {"status":500,"unhandled":true,"message":"HTTPError"} —
// no stack, no cause — so a plain console.error(error) reaches the log pipeline with
// the failure detail stripped. Expand Error-like args into a string that keeps the
// message, stack, and the full cause chain while redacting secrets and PII.
const CAUSE_DEPTH_LIMIT = 5;
const DESCRIPTION_LENGTH_LIMIT = 8_000;

export function describeError(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < CAUSE_DEPTH_LIMIT && current != null; depth++) {
    if (!(current instanceof Error)) {
      parts.push(
        typeof current === "string"
          ? redactString(current)
          : safeRedactSerialize(current, DESCRIPTION_LENGTH_LIMIT),
      );
      break;
    }
    const label = depth === 0 ? "" : "caused by: ";
    const status = describeStatus(current);
    const body = redactString(current.stack ?? `${current.name}: ${current.message}`);
    parts.push(`${label}${body}${status}`);
    current = current.cause;
  }
  return parts.join("\n").slice(0, DESCRIPTION_LENGTH_LIMIT);
}

function describeStatus(error: Error): string {
  const { status, statusCode } = error as { status?: unknown; statusCode?: unknown };
  const value = status ?? statusCode;
  return typeof value === "number" ? ` (status ${value})` : "";
}

function isErrorLike(value: unknown): value is Error {
  return value instanceof Error;
}

const INSTALLED_KEY = Symbol.for("campuswap.errorCaptureInstalled");
const g = globalThis as Record<symbol, boolean | undefined>;

if (!g[INSTALLED_KEY]) {
  g[INSTALLED_KEY] = true;

  // Wrap console.error so errors logged by any layer — including h3's internal
  // unhandled-error logging, which this file cannot hook directly — are both
  // recorded in the active request's AsyncLocalStorage and expanded/redacted.
  const originalConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const expanded = args.map((arg) => {
      if (isErrorLike(arg)) {
        record(arg);
        return describeError(arg);
      }
      if (typeof arg === "string") return redactString(arg);
      if (typeof arg === "object" && arg !== null) return redactValue(arg);
      return arg;
    });
    originalConsoleError(...expanded);
  };

  if (typeof globalThis.addEventListener === "function") {
    globalThis.addEventListener("error", (event) => record((event as ErrorEvent).error ?? event));
    globalThis.addEventListener("unhandledrejection", (event) =>
      record((event as PromiseRejectionEvent).reason),
    );
  }
}

export function consumeLastCapturedError(): unknown {
  const box = requestErrorStore.getStore();
  if (!box?.last) return undefined;
  const { error, at } = box.last;
  box.last = undefined;
  if (Date.now() - at > TTL_MS) return undefined;
  return error;
}
