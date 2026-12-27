// Home "Called it" slice: the latest Calls, numbered the same way as the track record.
// Pure, so the landing list and its tests share one ranking of stored rows.
import { numbered, type CalledLike, type Numbered } from "@/lib/called-list";

/** How many Calls the home Early Signal chapter shows. */
export const LANDING_CALLS = 3;

/**
 * Latest Calls, newest first, with the same numbers as /calls.
 * `numbered` needs the full newest-first list: Call #1 is the oldest.
 */
export function latestCalled<C extends CalledLike>(
  calls: C[],
  count = LANDING_CALLS,
): Numbered<C>[] {
  return numbered(calls).slice(0, count);
}
