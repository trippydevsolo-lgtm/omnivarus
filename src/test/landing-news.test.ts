import { describe, expect, it } from "vitest";

import { latestGraded, type NewsCall } from "@/lib/landing-news";

const call = (over: Partial<NewsCall>): NewsCall => ({
  id: 1,
  full_name: "a/one",
  called_at: "2026-12-20T00:00:00Z",
  stars_at_call: 100,
  stars_7d: null,
  checked_7d_at: null,
  ...over,
});

describe("latestGraded", () => {
  it("is null before any Call is graded", () => {
    expect(latestGraded([call({})])).toBeNull();
  });

  it("picks the most recently graded Call and numbers it in Call order", () => {
    const out = latestGraded([
      call({
        id: 9,
        full_name: "b/two",
        called_at: "2026-12-22T00:00:00Z",
        stars_7d: 393,
        checked_7d_at: "2026-12-29T00:00:00Z",
      }),
      call({
        id: 3,
        called_at: "2026-12-20T00:00:00Z",
        stars_7d: 150,
        checked_7d_at: "2026-12-27T00:00:00Z",
      }),
      call({ id: 12, full_name: "c/three", called_at: "2026-12-25T00:00:00Z" }),
    ]);
    expect(out).toMatchObject({ n: 2, fullName: "b/two", hit: true, pct: 293 });
    expect(out).toMatchObject({ base: 100, later: 393 });
  });

  it("reports a miss honestly, with no gain when the repo had no reading", () => {
    expect(
      latestGraded([call({ stars_7d: 105, checked_7d_at: "2026-12-27T00:00:00Z" })]),
    ).toMatchObject({ hit: false, pct: 5 });
    expect(latestGraded([call({ checked_7d_at: "2026-12-27T00:00:00Z" })])).toMatchObject({
      hit: false,
      pct: null,
    });
  });
});
