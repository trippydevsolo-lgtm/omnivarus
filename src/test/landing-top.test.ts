import { describe, expect, it } from "vitest";

import { callTags, first30dGrade, gradedCalls, hitLine, openCalls } from "@/lib/landing-top";

const call = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  full_name: `o/r${id}`,
  called_at: `2026-12-${String(10 + id).padStart(2, "0")}T00:00:00Z`,
  stars_at_call: 1000,
  stars_7d: null as number | null,
  checked_7d_at: null as string | null,
  checked_30d_at: null as string | null,
  stars_now: 1010 as number | null,
  ...extra,
});

describe("landing Top 5 and Called it helpers", () => {
  // Newest first, as the calls query returns them: Call #1 is the oldest.
  const calls = [
    call(4),
    call(3, { stars_7d: 1300, checked_7d_at: "2026-12-20T00:00:00Z" }),
    call(2, { stars_7d: 1050, checked_7d_at: "2026-12-19T00:00:00Z" }),
    call(1, { stars_7d: 1200, checked_7d_at: "2026-12-18T00:00:00Z" }),
  ];

  it("tags a listed repo with its Call number and state, case-insensitively", () => {
    const tags = callTags(calls, ["O/R4", "o/r3", "o/r2", "other/x"]);
    expect(tags).toEqual({
      "o/r4": { n: 4, state: "open" },
      "o/r3": { n: 3, state: "hit" },
      "o/r2": { n: 2, state: "miss" },
    });
  });

  it("splits open and graded Calls, latest graded first", () => {
    expect(openCalls(calls).map((r) => r.n)).toEqual([4]);
    expect(gradedCalls(calls).map((r) => r.n)).toEqual([3, 2, 1]);
  });

  it("measures an open Call against the +10% line in whole stars", () => {
    expect(hitLine(call(1, { stars_at_call: 678, stars_now: 698 }))).toMatchObject({
      line: 746,
      now: 698,
      past: false,
    });
    expect(hitLine(call(1, { stars_at_call: 2998, stars_now: 3371 })).past).toBe(true);
    expect(hitLine(call(1, { stars_now: null })).share).toBeNull();
  });

  it("dates the first 30-day grade from the oldest Call still waiting", () => {
    expect(new Date(first30dGrade(calls)!).toISOString()).toBe("2027-01-10T00:00:00.000Z");
    expect(first30dGrade([call(1, { checked_30d_at: "2027-01-10T00:00:00Z" })])).toBeNull();
  });
});
