const SENSITIVE_KEY_RE =
  /(?:token|apikey|api_key|secret|password|authorization|cookie|email|whatsapp|phone|mobile)/i;

const BEARER_RE = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
const SECRET_PREFIX_RE = /\b(?:sbp|cfut|GOCSPX|sb_secret)_[A-Za-z0-9_-]+/g;
const KV_SECRET_RE =
  /\b(apikey|api_key|access_token|refresh_token|authorization|secret|password|token)\s*([:=])\s*("[^"]*"|'[^']*'|[^\s,&;]+)/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?:\+?91[\s-]?)?(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/g;

const MAX_WALK_DEPTH = 6;

export function redactString(input: string): string {
  return input
    .replace(BEARER_RE, "Bearer [REDACTED]")
    .replace(JWT_RE, "[REDACTED_JWT]")
    .replace(SECRET_PREFIX_RE, "[REDACTED_SECRET]")
    .replace(KV_SECRET_RE, "$1$2[REDACTED]")
    .replace(EMAIL_RE, "[REDACTED_EMAIL]")
    .replace(PHONE_RE, "[REDACTED_PHONE]");
}

export function stripUrlSecrets(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, "http://localhost");
    const isAbsolute = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(rawUrl);
    const cleaned = isAbsolute ? `${parsed.origin}${parsed.pathname}` : parsed.pathname;
    return redactString(cleaned);
  } catch {
    const base = rawUrl.split(/[?#]/, 1)[0] ?? "";
    return redactString(base);
  }
}

export function redactValue(
  value: unknown,
  seen: WeakSet<object> = new WeakSet(),
  depth = 0,
): unknown {
  if (value == null) return value;
  if (typeof value === "string") return redactString(value);
  if (typeof value !== "object") return value;
  if (depth >= MAX_WALK_DEPTH) return "[Truncated]";
  if (seen.has(value)) return "[Circular]";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, seen, depth + 1));
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message),
      ...(value.stack ? { stack: redactString(value.stack) } : {}),
    };
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY_RE.test(key) ? "[REDACTED]" : redactValue(val, seen, depth + 1);
  }
  return out;
}

export function safeRedactSerialize(value: unknown, maxLength: number): string {
  try {
    const redacted = redactValue(value);
    const json = JSON.stringify(redacted);
    return (json ?? redactString(String(value))).slice(0, maxLength);
  } catch {
    return redactString(String(value)).slice(0, maxLength);
  }
}
