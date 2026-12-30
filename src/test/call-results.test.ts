// Results page logic: grades side by side, and "since the grade" never rewrites a grade.
import { describe, expect, it } from "vitest";

import {
  resultRow,
  resultRows,
  showRows,
  sortResults,
  summarize,
  type ResultCall,
} from "@/lib/call-results";

const call = (over: Partial<ResultCall>): ResultCall => ({
  id: 1,
  full_name: "o/r",
  called_at: "2026-12-21T11:41:12Z",
  stars_at_call: 1000,
  stars_7d: null,
  stars_30d: null,
  checked_7d_at: null,
  checked_30d_at: null,
  stars_now: 1050,
  ...over,
});
const graded7 = (stars_7d: number, stars_now: number | null) =>
  call({ stars_7d, checked_7d_at: "2026-12-28T12:25:00Z", stars_now });

describe("call results", () => {
  it("has no since-state before any grade", () => {
    const r = resultRow(call({}), 1);
    expect(r.g7).toBe("pending");
    expect(r.latest).toBeNull();
    expect(r.since).toBeNull();
    expect(r.pctNow).toBeCloseTo(0.05);
  });

  it("a hit that held is holding, a hit that fell back slipped, and the grade stays a hit", () => {
    expect(resultRow(graded7(1200, 1150), 1)).toMatchObject({ g7: "hit", since: "holding" });
    const slipped = resultRow(graded7(1200, 1050), 1);
    expect(slipped).toMatchObject({ g7: "hit", since: "slipped" });
  });

  it("a miss that reached the target later is late, and the grade stays a miss", () => {
    expect(resultRow(graded7(1050, 1100), 1)).toMatchObject({ g7: "miss", since: "late" });
    expect(resultRow(graded7(1050, 1060), 1)).toMatchObject({ g7: "miss", since: "below" });
  });

  it("compares with the 30-day target once the 30-day grade is in", () => {
    const c = call({
      stars_7d: 1200,
      checked_7d_at: "2026-12-28T12:25:00Z",
      stars_30d: 1300,
      checked_30d_at: "2027-01-20T12:25:00Z",
      stars_now: 1200,
    });
    // 1,200 is above the +10% 7-day target but under the +25% 30-day one.
    expect(resultRow(c, 1)).toMatchObject({ g30: "hit", latest: 30, since: "slipped" });
  });

  it("a graded repo with no reading today is gone", () => {
    expect(resultRow(graded7(1200, null), 1).since).toBe("gone");
  });

  it("numbers calls oldest first and lists graded calls only, filtered by the latest grade", () => {
    const rows = resultRows([call({ id: 3 }), graded7(1050, 1060), graded7(1200, 1200)]);
    expect(rows.map((r) => r.n)).toEqual([3, 2, 1]);
    expect(showRows(rows, "hits").map((r) => r.n)).toEqual([1]);
    expect(showRows(rows, "misses").map((r) => r.n)).toEqual([2]);
    // Call #3 has no grade yet: it lives on Already called, not on the scorecard.
    expect(showRows(rows, "all").map((r) => r.n)).toEqual([2, 1]);
  });

  it("sorts by gain with no-reading calls last", () => {
    const rows = resultRows([call({ id: 3 }), graded7(1050, 1060), graded7(1200, 1200)]);
    expect(sortResults(rows, "pct7").map((r) => r.n)).toEqual([1, 2, 3]);
    expect(sortResults(rows, "oldest").map((r) => r.n)).toEqual([1, 2, 3]);
    expect(sortResults(rows, "newest").map((r) => r.n)).toEqual([3, 2, 1]);
  });

  it("summarizes grades and since-states", () => {
    const s = summarize(resultRows([call({}), graded7(1050, 1100), graded7(1200, 1050)]));
    expect(s).toMatchObject({ graded7: 2, hits7: 1, graded30: 0, waiting: 1 });
    expect(s.since).toEqual({ holding: 0, slipped: 1, late: 1, below: 0, gone: 0 });
  });

  it("growth since the reading compares today with the latest grade's own reading", () => {
    expect(resultRow(call({}), 1).pctSince).toBeNull();
    expect(resultRow(graded7(1200, 1500), 1).pctSince).toBeCloseTo(0.25);
    expect(resultRow(graded7(1200, null), 1).pctSince).toBeNull();
    const at30 = resultRow(
      call({
        stars_7d: 1200,
        checked_7d_at: "2026-12-28T12:25:00Z",
        stars_30d: 2000,
        checked_30d_at: "2027-01-20T11:41:00Z",
        stars_now: 2100,
      }),
      1,
    );
    expect(at30.latest).toBe(30);
    expect(at30.pctSince).toBeCloseTo(0.05);
    // Display only: the grade and "since" are unchanged by it.
    expect(at30).toMatchObject({ g30: "hit", since: "holding" });
  });
});
