// The home hero's news chip: the most recently graded Call, hit or miss, with its number and 7-day gain.
// Display only: never an input to any score, label or Call.
import { HIT_7D, callOutcome } from "./early";

export type NewsCall = {
  id: number;
  full_name: string;
  called_at: string;
  stars_at_call: number;
  stars_7d: number | null;
  checked_7d_at: string | null;
};

export type GradedNews = {
  /** Public Call number, the same order as /calls/<n>: called time, then id. */
  n: number;
  fullName: string;
  hit: boolean;
  /** Whole-percent 7-day gain, or null when the repo had no reading at the mark. */
  pct: number | null;
  /** Stars stored at the call. Missing from home snapshots saved before 2 Jan 2027. */
  base?: number;
  /** Stars read at the day-7 mark, or null when the repo was gone. */
  later?: number | null;
};

export function latestGraded(calls: NewsCall[]): GradedNews | null {
  const ordered = [...calls].sort(
    (a, b) => Date.parse(a.called_at) - Date.parse(b.called_at) || a.id - b.id,
  );
  let best: { c: NewsCall; n: number; at: number } | null = null;
  ordered.forEach((c, i) => {
    if (!c.checked_7d_at) return;
    const at = Date.parse(c.checked_7d_at);
    if (!best || at > best.at || (at === best.at && i + 1 > best.n)) best = { c, n: i + 1, at };
  });
  if (!best) return null;
  const { c, n } = best as { c: NewsCall; n: number };
  const outcome = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at);
  const pct =
    c.stars_7d !== null && c.stars_at_call > 0
      ? Math.round(((c.stars_7d - c.stars_at_call) / c.stars_at_call) * 100)
      : null;
  return {
    n,
    fullName: c.full_name,
    hit: outcome === "hit",
    pct,
    base: c.stars_at_call,
    later: c.stars_7d,
  };
}
