/**
 * Shared bot defenses for public forms, beyond the honeypot every form
 * already has: a per-IP rate limit (KV) and a form-timing trap (a
 * client-stamped render time — a real person takes a few seconds to
 * fill a form; a stamp that's PRESENT but sub-second is a script).
 *
 * By default a missing stamp (no-JS, a cached prefetch) is never
 * penalized on its own — only an impossibly fast one counts against the
 * submitter. Pass `requireStamp: true` on a form whose destination is
 * JS-only anyway (e.g. signup, which leads straight into the app's
 * dashboard) — there, a raw scripted POST with no stamp at all is the
 * actual bot signature worth catching, not a real degraded-JS visitor.
 */

/** True if `rendered_at` is missing (when required) or suspiciously fast. */
export function submittedTooFast(
  renderedAt: number,
  opts: { minMs?: number; requireStamp?: boolean } = {},
): boolean {
  const { minMs = 1500, requireStamp = false } = opts;
  if (renderedAt <= 0) return requireStamp;
  return Date.now() - renderedAt < minMs;
}

/**
 * Per-IP-per-window counter in KV. Returns true once `limit` is exceeded
 * for this IP within the current hour. Never throws — a KV hiccup never
 * blocks a real submission.
 */
export async function overRateLimit(
  env: Env,
  bucket: string,
  ip: string,
  limit: number,
): Promise<boolean> {
  try {
    const key = `${bucket}:${ip}:${Math.floor(Date.now() / 3_600_000)}`;
    const n = Number((await env.CONFIG.get(key)) ?? "0") + 1;
    await env.CONFIG.put(key, String(n), { expirationTtl: 3600 });
    return n > limit;
  } catch {
    return false;
  }
}

export function clientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") ?? "unknown";
}
