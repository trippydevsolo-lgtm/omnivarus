import { describe, expect, it } from "vitest";

import type { CallRow } from "@/components/call-receipt";
import { numbered, pageOf, sortCalled, topCalls } from "@/lib/called-list";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 24);
const row = (id: number, daysAgo: number, at: number, now: number, s7: number | null = null) =>
  ({
    id,
    repo_id: id,
    full_name: `o/r${id}`,
    called_at: new Date(NOW - daysAgo * DAY).toISOString(),
    score: 72,
    confidence: 75,
    stars_at_call: at,
    stars_7d: s7,
    stars_30d: null,
    checked_7d_at: s7 === null ? null : new Date(NOW).toISOString(),
    checked_30d_at: null,
    stars_now: now,
    score_now: 60,
  }) as CallRow;

describe("Already called list", () => {
  // Big repo gains more raw stars but less of its own target.
  const calls = [
    row(3, 1, 10_000, 10_500),
    row(2, 2, 1_000, 1_090),
    row(1, 9, 2_000, 2_400, 2_300),
  ];
  it("numbers calls oldest = #1 whatever the input order", () => {
    expect(numbered(calls).map((x) => [x.c.id, x.n])).toEqual([
      [3, 3],
      [2, 2],
      [1, 1],
    ]);
  });
  it("ranks the top by progress to the target, not raw stars", () => {
    // #1 graded +15% (uses its 7-day reading), #2 +9%, #3 +5%.
    expect(topCalls(calls, 5).map((x) => x.n)).toEqual([1, 2, 3]);
    expect(topCalls(calls, 2)).toHaveLength(2);
  });
  it("sorts by raw gain when asked", () => {
    expect(sortCalled(numbered(calls), "gain").map((x) => x.n)).toEqual([3, 1, 2]);
    expect(sortCalled(numbered(calls), "oldest").map((x) => x.n)).toEqual([1, 2, 3]);
  });
  it("pages 25 at a time and clamps the page", () => {
    const many = Array.from({ length: 60 }, (_, i) => row(i + 1, 60 - i, 1000, 1000));
    const p = pageOf(numbered(many), 9);
    expect(p.pages).toBe(3);
    expect(p.page).toBe(3);
    expect(p.rows).toHaveLength(10);
    expect(pageOf([], 1)).toMatchObject({ pages: 1, page: 1, total: 0 });
  });
});
