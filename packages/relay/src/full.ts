/**
 * The hosted relay shares one Cloudflare account, and an account's allowance can run out for everyone.
 * Phones and computers are told so, or people would look for the fault in their own internet.
 */
export interface Trouble { error: string; reason: "full" | "down"; /** when it works again, if known */ until?: number }

/** The free plan's daily allowances start again at midnight UTC. */
export function nextMidnightUtc(now = Date.now()): number {
  return new Date(now).setUTCHours(24, 0, 0, 0);
}

export function troubleFrom(e: unknown, now = Date.now()): Trouble {
  const m = String((e as Error)?.message ?? e);
  if (/exceeded.*free tier/i.test(m)) return { error: "the relay has used up today's allowance", reason: "full", until: nextMidnightUtc(now) };
  if (/exceeded.*spending cap|SQLITE_FULL|database or disk is full/i.test(m)) return { error: "the relay is full", reason: "full" };
  return { error: "internal error", reason: "down" };
}
