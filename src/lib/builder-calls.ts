// Builder profile: which Calls landed on a builder's repos, each with its number, its latest grade
// or how it is doing before its 7-day mark. Pure, so the numbering and grades match /calls and
// /calls/results exactly. Display only: nothing here changes a grade, a score or a Call.
import { HIT_30D, HIT_7D, callOutcome, callProgress } from "./early";

const DAY = 86_400_000;

export type BuilderCallInput = {
  id: number;
  repo_id: number;
  full_name: string;
  called_at: string;
  stars_at_call: number;
  stars_7d: number | null;
  checked_7d_at: string | null;
  stars_30d: number | null;
  checked_30d_at: string | null;
};

export type BuilderCall = {
  n: number;
  full_name: string;
  called_at: string;
  /** The latest grade: 30 once the 30-day grade is in, else 7, else null (not graded yet). */
  latest: 7 | 30 | null;
  grade: "hit" | "miss" | null;
  /** Before the 7-day grade: whether today's stars are at or above the +10% target. Null with no reading. */
  aboveTarget: boolean | null;
  /** When the next grade is due (ms), or null once the 30-day grade is in. */
  nextDue: number | null;
};

/**
 * Call numbers follow the same order as /calls/<n>: by call time, then id. `order` is every Call's
 * id and time; `mine` the builder's Calls; `starsNow` today's stars by repo id.
 */
export function builderCalls(
  order: { id: number; called_at: string }[],
  mine: BuilderCallInput[],
  starsNow: Map<number, number>,
): BuilderCall[] {
  const sorted = [...order].sort(
    (a, b) => new Date(a.called_at).getTime() - new Date(b.called_at).getTime() || a.id - b.id,
  );
  const num = new Map(sorted.map((c, i) => [c.id, i + 1]));
  return mine
    .filter((c) => num.has(c.id))
    .map((c) => {
      const g7 = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at);
      const g30 = callOutcome(c.stars_at_call, c.stars_30d, HIT_30D, c.checked_30d_at);
      const latest: 7 | 30 | null = g30 !== "pending" ? 30 : g7 !== "pending" ? 7 : null;
      const at = new Date(c.called_at).getTime();
      const now = starsNow.get(c.repo_id) ?? null;
      const p = latest === null ? callProgress(c.stars_at_call, now, HIT_7D) : null;
      return {
        n: num.get(c.id)!,
        full_name: c.full_name,
        called_at: c.called_at,
        latest,
        grade:
          latest === 30 ? (g30 as "hit" | "miss") : latest === 7 ? (g7 as "hit" | "miss") : null,
        aboveTarget: p ? p.toTarget >= 1 : null,
        nextDue: latest === 30 ? null : at + (latest === 7 ? 30 : 7) * DAY,
      };
    })
    .sort((a, b) => b.n - a.n);
}
