import { describe, expect, it } from "vitest";

import { recentCalls } from "@/components/already-called";
import type { CallRow } from "@/components/call-receipt";

const DAY = 86_400_000;
const row = (id: number, daysAgo: number, now: number): CallRow => ({
  id,
  full_name: `o/r${id}`,
  called_at: new Date(now - daysAgo * DAY).toISOString(),
  score: 72,
  stars_at_call: 1000,
  stars_7d: null,
  stars_30d: null,
  stars_now: 1050,
  score_now: 58,
});

describe("recentCalls", () => {
  it("keeps calls inside the 30-day window, newest first, with their Call numbers", () => {
    const now = Date.UTC(2026, 11, 22);
    const calls = [row(3, 1, now), row(2, 29, now), row(1, 31, now)];
    const out = recentCalls(calls, now);
    expect(out.map((x) => [x.c.id, x.n])).toEqual([
      [3, 3],
      [2, 2],
    ]);
  });
  it("is empty with no calls", () => {
    expect(recentCalls([], Date.now())).toEqual([]);
  });
});
