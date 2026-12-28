// The Already called page and the Calls top 5: every Call with its number, its 7-day result so far
// and the sorts the page offers. Pure functions, so the ranking is tested and the same everywhere.
import { HIT_7D, NO_REPEAT_DAYS, callOutcome } from "@/lib/early";

const DAY = 86_400_000;

export type CalledLike = {
  id: number;
  full_name: string;
  called_at: string;
  stars_at_call: number;
  stars_7d: number | null;
  checked_7d_at?: string | null;
  stars_now: number | null;
};

export const CALLED_SORTS = ["newest", "oldest", "progress", "due", "gain", "pct"] as const;
/**
 * Sorts on the Already called page, a live log. The gain sorts belong to Results, the scorecard;
 * an old ?sort=gain link falls back to Newest.
 */
export const CALLED_PAGE_SORTS = ["newest", "oldest", "due", "progress"] as const;
export type CalledSort = (typeof CALLED_SORTS)[number];
export const CALLED_PAGE_SIZE = 25;

export type Numbered<C> = { c: C; n: number };

/** Calls arrive newest first; Call #1 is the oldest. */
export function numbered<C extends CalledLike>(calls: C[]): Numbered<C>[] {
  return calls.map((c, i) => ({ c, n: calls.length - i }));
}

/** Stars the 7-day result is judged on: the 7-day reading once graded, else the latest reading. */
export function judgedStars(c: CalledLike): number | null {
  const graded =
    callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null) !== "pending";
  return graded ? c.stars_7d : c.stars_now;
}

/** Stars gained since the call (null when there is no reading, such as a repo that is gone). */
export function starGain(c: CalledLike): number | null {
  const s = judgedStars(c);
  return s === null ? null : s - c.stars_at_call;
}

/** Change since the call as a fraction (0.1 = +10%). */
export function pctGain(c: CalledLike): number | null {
  const s = judgedStars(c);
  return s === null || c.stars_at_call <= 0 ? null : (s - c.stars_at_call) / c.stars_at_call;
}

/**
 * How far along the +10% 7-day target a Call is (1 = target reached; can pass 1). Every Call has the
 * same +10% target, so this ranks Calls fairly whatever their size: raw stars would always favour
 * the biggest repo.
 */
export function progress(c: CalledLike): number | null {
  const p = pctGain(c);
  return p === null ? null : p / HIT_7D;
}

/** When the 7-day grade is due, or null once it has been recorded. */
export function dueAt(c: CalledLike): number | null {
  if (c.stars_7d !== null || c.checked_7d_at) return null;
  return new Date(c.called_at).getTime() + 7 * DAY;
}

/** True while the repo can't be called again (inside the 30-day no-repeat window). */
export function coolingDown(c: CalledLike, now: number): boolean {
  return new Date(c.called_at).getTime() + NO_REPEAT_DAYS * DAY > now;
}

const last = (x: number | null, desc: boolean) =>
  x === null ? Number.POSITIVE_INFINITY : desc ? -x : x;

export function sortCalled<C extends CalledLike>(
  rows: Numbered<C>[],
  sort: CalledSort,
): Numbered<C>[] {
  const out = [...rows];
  const by = (key: (r: Numbered<C>) => number) => out.sort((a, b) => key(a) - key(b) || b.n - a.n);
  switch (sort) {
    case "oldest":
      return out.sort((a, b) => a.n - b.n);
    case "progress":
      return by((r) => last(progress(r.c), true));
    case "gain":
      return by((r) => last(starGain(r.c), true));
    case "pct":
      return by((r) => last(pctGain(r.c), true));
    case "due":
      return by((r) => last(dueAt(r.c), false));
    default:
      return out.sort((a, b) => b.n - a.n);
  }
}

/** The best Calls so far by progress toward their 7-day target; Calls with no reading never make it. */
export function topCalls<C extends CalledLike>(calls: C[], count = 5): Numbered<C>[] {
  return sortCalled(numbered(calls), "progress")
    .filter((r) => progress(r.c) !== null)
    .slice(0, count);
}

export function pageOf<T>(rows: T[], page: number, size = CALLED_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), page: p, pages, total: rows.length };
}
