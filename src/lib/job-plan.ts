// Which steps each scheduled tick runs. Every tick is its own short run on the host, which stops
// background work about 10 seconds after it replies, so the heavy steps are spread over ticks
// instead of sharing one (where the malware guard and enrich were cut off).
import { READING_PARTS_COUNT } from "./job-constants";

export type Step =
  | "grade"
  | "readings"
  | "guard"
  | "early"
  | "discovery"
  | "sweep"
  | "enrich"
  | "qday"
  | "ledger"
  | "history";

/** The readings tick that runs only the malware guard, and the one that also scores Early Signal. */
export const GUARD_PART = READING_PARTS_COUNT - 2;
export const EARLY_PART = READING_PARTS_COUNT - 1;

export function stepsFor(job: string, part: number): Step[] {
  // Sector history first: a cheap check, and one closed day at most when a day is missing. It ran
  // after the scan at first and never got its turn: a slow scan used the tick, a cut-off one ended it.
  // Grading goes first on every tick: one small read when nothing is due. Call #2 marked at 05:25
  // on 30 Dec and waited for the 06:23 scoring run; the Q-Day tick every 10 minutes and the
  // readings ticks now grade a Call within minutes of its mark (see gradeDue).
  if (job === "qday") return ["grade", "history", "qday"];
  if (job === "readings") {
    // Cheap fingerprint check first; publish only when today is missing, then the guard.
    // No grade step here: this tick's time is budgeted between the ledger publish and the guard.
    if (part === GUARD_PART) return ["ledger", "guard"];
    // Early Signal first: on 25 Dec the run was cut off right after the readings write, before
    // scoring began. Scoring uses the readings already stored, so it needn't wait for this hour's.
    // Scoring grades too, so this tick needs no separate grade step.
    if (part === EARLY_PART) return ["early", "readings"];
    return ["grade", "readings"];
  }
  // Discovery first: it returns after one read unless its daily run is due, and from 28 Dec it was
  // cut off every hour after enrich and never finished. On the one hour a day it runs, enrich
  // skips that tick (see deferEnrich) and runs next hour.
  return ["discovery", "enrich", "sweep"];
}

/**
 * Whether enrich should wait for next hour's tick: the daily discovery run already used this tick's
 * time, and enrich started after it was cut off (29 Dec 10:25). Enrich runs hourly, so one hour late
 * is harmless, and a cut-off run would leave it half done.
 */
export function deferEnrich(discoveryRan: boolean): boolean {
  return discoveryRan;
}

/** Today's star-reading slice size: at most one eighth of the catalogue, never more than before. */
export function readingsCap(total: number, parts = READING_PARTS_COUNT): number {
  if (total <= 0) return 0;
  return Math.ceil(total / parts);
}

/**
 * Whether a step's last run started but never finished: its start is newer than its last finish
 * and old enough that it can't still be running.
 */
export function unfinished(startedAt: number | null, doneAt: number | null, now: number): boolean {
  if (startedAt === null) return false;
  if (doneAt !== null && doneAt >= startedAt) return false;
  return now - startedAt > 5 * 60_000;
}

/** Rows never scored, then the longest since scored, so a run cut short covers the rest next time. */
export function staleFirst<T extends { id: number }>(
  rows: T[],
  scoredAt: Map<number, number>,
): T[] {
  const at = (r: T) => scoredAt.get(r.id) ?? -Infinity;
  return [...rows].sort((a, b) => at(a) - at(b));
}

/**
 * Runs fn over items, `width` at a time, and starts no new item once `budgetMs` has passed, so a
 * slow step stops cleanly inside the host's limit instead of being cut off half-way.
 */
export async function budgeted<T, R>(
  items: T[],
  width: number,
  budgetMs: number,
  fn: (item: T) => Promise<R>,
  now: () => number = Date.now,
): Promise<R[]> {
  const start = now();
  const out: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length && now() - start < budgetMs) {
      const item = items[next++] as T;
      out.push(await fn(item));
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, worker));
  return out;
}

/** Sector history writes only before this much of the tick has passed. */
export const HISTORY_DEADLINE_MS = 7000;

/**
 * Whether the Q-Day scan waits for the next tick, ten minutes on: a history day was written (or
 * started) in this one, so the two don't share the host's 10 seconds. Only while days are missing:
 * the first 15 ticks, then once a day.
 */
export function deferQday(history: unknown): boolean {
  const status = (history as { status?: string } | undefined)?.status;
  return status === "recorded" || status === "out-of-time";
}

/** A Call's 7- or 30-day mark that has passed with no grade written yet. */
export type GradeRow = {
  called_at: string;
  stars_7d: number | null;
  checked_7d_at: string | null;
  stars_30d: number | null;
  checked_30d_at: string | null;
};

const MARK_DAYS_MS = (days: number) => days * 86_400_000;

/** Whether any Call has passed a mark it has no grade for, so the grading pass is worth running. */
/** How far ahead of a mark the grade step takes its own star reading for that Call. */
export const PRE_MARK_WINDOW_MS = 15 * 60_000;

/**
 * Whether a Call has an ungraded 7- or 30-day mark coming within `windowMs`, so the grade step reads
 * its stars now. The Q-Day tick runs every 10 minutes, so a 15-minute window gives every mark a
 * reading from shortly before it, instead of whenever the stalest-first readings reached the repo
 * (Call #2's last reading before its 05:25 mark was at 04:14).
 */
export function markSoon(c: GradeRow, now: number, windowMs = PRE_MARK_WINDOW_MS): boolean {
  const at = Date.parse(c.called_at);
  if (!Number.isFinite(at)) return false;
  const soon = (days: number) => {
    const mark = at + MARK_DAYS_MS(days);
    return now < mark && mark - now <= windowMs;
  };
  return (
    (c.stars_7d === null && c.checked_7d_at === null && soon(7)) ||
    (c.stars_30d === null && c.checked_30d_at === null && soon(30))
  );
}

export function gradeDue(rows: GradeRow[], now: number): boolean {
  return rows.some((c) => {
    const at = Date.parse(c.called_at);
    if (!Number.isFinite(at)) return false;
    const due7 = c.stars_7d === null && c.checked_7d_at === null && now >= at + MARK_DAYS_MS(7);
    const due30 = c.stars_30d === null && c.checked_30d_at === null && now >= at + MARK_DAYS_MS(30);
    return due7 || due30;
  });
}
