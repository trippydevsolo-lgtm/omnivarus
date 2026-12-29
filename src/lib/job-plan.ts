// Which steps each scheduled tick runs. Every tick is its own short run on the host, which stops
// background work about 10 seconds after it replies, so the heavy steps are spread over ticks
// instead of sharing one (where the malware guard and enrich were cut off).
import { READING_PARTS_COUNT } from "./job-constants";

export type Step =
  "readings" | "guard" | "early" | "discovery" | "sweep" | "enrich" | "qday" | "ledger" | "history";

/** The readings tick that runs only the malware guard, and the one that also scores Early Signal. */
export const GUARD_PART = READING_PARTS_COUNT - 2;
export const EARLY_PART = READING_PARTS_COUNT - 1;

export function stepsFor(job: string, part: number): Step[] {
  // Sector history first: a cheap check, and one closed day at most when a day is missing. It ran
  // after the scan at first and never got its turn: a slow scan used the tick, a cut-off one ended it.
  if (job === "qday") return ["history", "qday"];
  if (job === "readings") {
    // Cheap fingerprint check first; publish only when today is missing, then the guard.
    if (part === GUARD_PART) return ["ledger", "guard"];
    // Early Signal first: on 25 Dec the run was cut off right after the readings write, before
    // scoring began. Scoring uses the readings already stored, so it needn't wait for this hour's.
    if (part === EARLY_PART) return ["early", "readings"];
    return ["readings"];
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
