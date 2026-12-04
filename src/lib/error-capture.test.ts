import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("error-capture", () => {
  const originalError = console.error;
  let silencedOriginal: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    delete (globalThis as Record<symbol, unknown>)[Symbol.for("campuswap.errorCaptureInstalled")];
    silencedOriginal = vi.fn();
    console.error = silencedOriginal as unknown as typeof console.error;
  });

  afterEach(() => {
    console.error = originalError;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("isolates captured errors across concurrent async requests", async () => {
    const { consumeLastCapturedError, runWithErrorCapture } = await import("./error-capture");
    const errA = new Error("request A boom");

    let seenByB: unknown = "unset";
    let seenByA: unknown = "unset";

    await Promise.all([
      runWithErrorCapture(async () => {
        console.error(errA);
        await new Promise((r) => setTimeout(r, 15));
        seenByA = consumeLastCapturedError();
      }),
      runWithErrorCapture(async () => {
        await new Promise((r) => setTimeout(r, 5));
        seenByB = consumeLastCapturedError();
      }),
    ]);

    expect(seenByB).toBeUndefined();
    expect(seenByA).toBe(errA);
    expect(silencedOriginal).toHaveBeenCalledTimes(1);
  });

  it("expires captured errors after TTL_MS and consumes at most once", async () => {
    vi.useFakeTimers();
    const { consumeLastCapturedError, runWithErrorCapture } = await import("./error-capture");
    const err = new Error("stale failure");

    runWithErrorCapture(() => {
      console.error(err);
      vi.advanceTimersByTime(6_000);
      expect(consumeLastCapturedError()).toBeUndefined();

      console.error(err);
      expect(consumeLastCapturedError()).toBe(err);
      expect(consumeLastCapturedError()).toBeUndefined();
    });
  });

  it("redacts bearer tokens, JWTs, API keys, emails, and phone numbers in describeError", async () => {
    const { describeError } = await import("./error-capture");
    const root = new Error(
      "Bearer abc.def.ghi eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature123 apikey=supersecret user=student@greatlakes.edu.in phone=+91 9876543210",
    );
    const wrapped = new Error("outer failure", { cause: root });
    const out = describeError(wrapped);

    expect(out).not.toContain("abc.def.ghi");
    expect(out).not.toContain("signature123");
    expect(out).not.toContain("supersecret");
    expect(out).not.toContain("student@greatlakes.edu.in");
    expect(out).not.toContain("9876543210");
    expect(out).toContain("[REDACTED]");
    expect(out).toContain("[REDACTED_JWT]");
    expect(out).toContain("[REDACTED_EMAIL]");
    expect(out).toContain("[REDACTED_PHONE]");
  });
});
