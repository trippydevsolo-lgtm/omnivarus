// Home "Top 5 right now" and "Called it": which Calls a listed repo has, the open Calls' distance to
// their hit line, the latest graded Calls, and when the first 30-day grade lands. Pure functions, so
// the landing and its tests share one reading of the stored rows. Display only: never an input to
// any score, label, grade or Call.
import { numbered, type CalledLike } from "@/lib/called-list";
import { HIT_7D, callOutcome, targetStars } from "@/lib/early";

const DAY = 86_400_000;

export type CallTag = { n: number; state: "open" | "hit" | "miss" };

type Gradeable = CalledLike & { checked_30d_at?: string | null };

/** The 7-day state of one Call: open until its grade is recorded. */
type Graded = Pick<
  CalledLike,
  "full_name" | "called_at" | "stars_at_call" | "stars_7d" | "checked_7d_at"
>;

export function callState(c: Graded): CallTag["state"] {
  const r = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null);
  return r === "pending" ? "open" : r;
}

/**
 * The newest Call of each named repo, numbered as on /calls. `calls` must be the full newest-first
 * list, because Call #1 is the oldest.
 */
export function callTags(calls: Graded[], names: string[]): Record<string, CallTag> {
  const want = new Set(names.map((n) => n.toLowerCase()));
  const out: Record<string, CallTag> = {};
  for (const [i, c] of calls.entries()) {
    const n = calls.length - i;
    const key = c.full_name.toLowerCase();
    if (!want.has(key) || out[key]) continue;
    out[key] = { n, state: callState(c) };
  }
  return out;
}

export const tagFor = (tags: Record<string, CallTag> | null | undefined, fullName: string) =>
  tags?.[fullName.toLowerCase()] ?? null;

/** An open Call's stars now against its 7-day hit line, for the landing bar. */
export function hitLine(c: CalledLike) {
  const line = targetStars(c.stars_at_call, HIT_7D);
  const now = c.stars_now;
  const span = line - c.stars_at_call;
  const share =
    now === null || span <= 0 ? null : Math.max(0, Math.min(1, (now - c.stars_at_call) / span));
  return {
    line,
    now,
    share,
    past: now !== null && now >= line,
    due: Date.parse(c.called_at) + 7 * DAY,
  };
}

/** Open Calls (7-day grade not recorded yet), newest first, numbered as on /calls. */
export function openCalls<C extends CalledLike>(calls: C[], count = 3) {
  return numbered(calls)
    .filter(({ c }) => callState(c) === "open")
    .slice(0, count);
}

/** The latest graded Calls, most recently graded first, numbered as on /calls. */
export function gradedCalls<C extends CalledLike>(calls: C[], count = 3) {
  return numbered(calls)
    .filter(({ c }) => callState(c) !== "open")
    .sort(
      (a, b) =>
        Date.parse(b.c.checked_7d_at ?? b.c.called_at) -
          Date.parse(a.c.checked_7d_at ?? a.c.called_at) || b.n - a.n,
    )
    .slice(0, count);
}

/** When the first 30-day grade is due: the oldest Call still waiting for it. Null when none waits. */
export function first30dGrade(
  calls: { called_at: string; checked_30d_at?: string | null }[],
): number | null {
  let first: number | null = null;
  for (const c of calls) {
    if (c.checked_30d_at) continue;
    const due = Date.parse(c.called_at) + 30 * DAY;
    if (first === null || due < first) first = due;
  }
  return first;
}
