// Which steps each scheduled tick runs. Every tick is its own short run on the host, which stops
// background work about 10 seconds in, so the heavy steps are spread over separate ticks instead of
// running one after another in a single tick (where the malware guard and Early Signal never got a turn).
import { READING_PARTS_COUNT } from "./job-constants";

export type Step = "readings" | "guard" | "early" | "discovery" | "sweep" | "enrich" | "qday";

/** The readings tick that also runs the malware guard, and the one that also scores Early Signal. */
export const GUARD_PART = READING_PARTS_COUNT - 2;
export const EARLY_PART = READING_PARTS_COUNT - 1;

export function stepsFor(job: string, part: number): Step[] {
  if (job === "qday") return ["qday"];
  if (job === "readings") {
    if (part === GUARD_PART) return ["readings", "guard"];
    // Early Signal first: on 25 Dec the run was cut off right after the readings write, before
    // scoring began. Scoring uses the readings already stored, so it needn't wait for this hour's.
    if (part === EARLY_PART) return ["early", "readings"];
    return ["readings"];
  }
  // The main tick: discovery (daily, quick), the sector sweep, then outside evidence on a time budget.
  return ["discovery", "sweep", "enrich"];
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
