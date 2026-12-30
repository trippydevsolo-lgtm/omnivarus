// The Results page (/calls/results): every Call's 7- and 30-day grades side by side, plus how each
// graded Call has done since. Pure functions, so the counts are tested.
//
// A grade never changes. "Since the grade" only compares today's stars with the same target the
// grade used (+10% at 7 days, +25% at 30 days) and is labelled that way everywhere it shows.
import { HIT_30D, HIT_7D, callOutcome, targetStars } from "@/lib/early";

export type ResultCall = {
  id: number;
  full_name: string;
  called_at: string;
  stars_at_call: number;
  stars_7d: number | null;
  stars_30d: number | null;
  checked_7d_at?: string | null;
  checked_30d_at?: string | null;
  stars_now: number | null;
};

export type Grade = "hit" | "miss" | "pending";
/**
 * Since the latest grade:
 * - holding: graded a hit and today's stars are still at or above that target
 * - slipped: graded a hit, today's stars are back under that target
 * - late: graded a miss, today's stars have reached that target since
 * - below: graded a miss and still under that target
 * - gone: graded, but there is no reading today (the repo was removed or renamed)
 */
export type SinceGrade = "holding" | "slipped" | "late" | "below" | "gone";

export type ResultRow<C extends ResultCall = ResultCall> = {
  c: C;
  n: number;
  g7: Grade;
  g30: Grade;
  /** The grade "since" compares with: 30 once the 30-day grade is in, else 7, else null. */
  latest: 7 | 30 | null;
  since: SinceGrade | null;
  /** Change since the call as a fraction (0.1 = +10%); null with no reading. */
  pct7: number | null;
  pct30: number | null;
  pctNow: number | null;
  /**
   * Change from the latest grade's own reading (the day-7 or day-30 stars) to today, as a
   * fraction. Display only: it never changes a grade or "since". Null with no grade or no reading.
   */
  pctSince: number | null;
};

const pct = (at: number, later: number | null) =>
  later === null || at <= 0 ? null : (later - at) / at;

export function resultRow<C extends ResultCall>(c: C, n: number): ResultRow<C> {
  const g7 = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null);
  const g30 = callOutcome(c.stars_at_call, c.stars_30d, HIT_30D, c.checked_30d_at ?? null);
  const latest = g30 !== "pending" ? 30 : g7 !== "pending" ? 7 : null;
  let since: SinceGrade | null = null;
  if (latest !== null) {
    const grade = latest === 30 ? g30 : g7;
    const target = targetStars(c.stars_at_call, latest === 30 ? HIT_30D : HIT_7D);
    if (c.stars_now === null) since = "gone";
    else if (grade === "hit") since = c.stars_now >= target ? "holding" : "slipped";
    else since = c.stars_now >= target ? "late" : "below";
  }
  return {
    c,
    n,
    g7,
    g30,
    latest,
    since,
    pct7: pct(c.stars_at_call, c.stars_7d),
    pct30: pct(c.stars_at_call, c.stars_30d),
    pctNow: pct(c.stars_at_call, c.stars_now),
    pctSince:
      latest === null ? null : pct((latest === 30 ? c.stars_30d : c.stars_7d) ?? 0, c.stars_now),
  };
}

/** Calls arrive newest first; Call #1 is the oldest. */
export const resultRows = <C extends ResultCall>(calls: C[]) =>
  calls.map((c, i) => resultRow(c, calls.length - i));

export const RESULT_SHOWS = ["all", "hits", "misses"] as const;
export type ResultShow = (typeof RESULT_SHOWS)[number];

/**
 * Results is the scorecard, so it lists graded Calls only ("all" = every graded Call); Calls still
 * in play live on Already called. Filter by the latest grade.
 */
export function showRows<C extends ResultCall>(rows: ResultRow<C>[], show: ResultShow) {
  return rows.filter((r) => {
    if (r.latest === null) return false;
    const g = r.latest === 30 ? r.g30 : r.g7;
    return show === "all" ? true : show === "hits" ? g === "hit" : g === "miss";
  });
}

export const RESULT_SORTS = ["newest", "oldest", "pct7", "pct30", "now"] as const;
export type ResultSort = (typeof RESULT_SORTS)[number];

const desc = (x: number | null) => (x === null ? Number.POSITIVE_INFINITY : -x);

/** Sort a copy. Calls without the number sorted on go last; ties keep the newest first. */
export function sortResults<C extends ResultCall>(rows: ResultRow<C>[], sort: ResultSort) {
  const key = (r: ResultRow<C>) =>
    sort === "pct7"
      ? desc(r.pct7)
      : sort === "pct30"
        ? desc(r.pct30)
        : sort === "now"
          ? desc(r.pctNow)
          : sort === "oldest"
            ? r.n
            : -r.n;
  return [...rows].sort((a, b) => key(a) - key(b) || b.n - a.n);
}

export type ResultSummary = {
  graded7: number;
  hits7: number;
  graded30: number;
  hits30: number;
  waiting: number;
  since: Record<SinceGrade, number>;
};

export function summarize(rows: ResultRow[]): ResultSummary {
  const since: Record<SinceGrade, number> = { holding: 0, slipped: 0, late: 0, below: 0, gone: 0 };
  let graded7 = 0;
  let hits7 = 0;
  let graded30 = 0;
  let hits30 = 0;
  let waiting = 0;
  for (const r of rows) {
    if (r.g7 !== "pending") graded7++;
    if (r.g7 === "hit") hits7++;
    if (r.g30 !== "pending") graded30++;
    if (r.g30 === "hit") hits30++;
    if (r.latest === null) waiting++;
    if (r.since) since[r.since]++;
  }
  return { graded7, hits7, graded30, hits30, waiting, since };
}
