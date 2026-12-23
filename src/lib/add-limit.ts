/**
 * How many new repositories one signed-in account may add per hour (Docs, "Data source").
 * Kept in memory on each server instance: it slows a runaway script, the sign-in requirement
 * does the real gating. Pure apart from the clock; tested.
 */
export const ADDS_PER_HOUR = 20;
const HOUR = 3_600_000;

export function createAddLimit(opts: { max?: number; now?: () => number; users?: number } = {}) {
  const max = opts.max ?? ADDS_PER_HOUR;
  const now = opts.now ?? Date.now;
  const cap = opts.users ?? 2_000;
  const seen = new Map<string, number[]>();
  /** True and counted when this account may add one more now. */
  return function allow(userId: string): boolean {
    const t = now();
    const recent = (seen.get(userId) ?? []).filter((at) => t - at < HOUR);
    if (recent.length >= max) {
      seen.set(userId, recent);
      return false;
    }
    recent.push(t);
    seen.delete(userId);
    seen.set(userId, recent);
    while (seen.size > cap) {
      const oldest = seen.keys().next().value;
      if (oldest === undefined) break;
      seen.delete(oldest);
    }
    return true;
  };
}
