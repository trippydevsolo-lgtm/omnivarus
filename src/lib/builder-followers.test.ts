import { describe, expect, it } from "vitest";

import { builderFollowers } from "./builder-followers";

describe("builderFollowers", () => {
  it("needs 3 readings spanning 7 days", () => {
    expect(
      builderFollowers([
        { day: "2026-12-14", followers: 10 },
        { day: "2026-12-30", followers: 20 },
      ]),
    ).toBeNull();
    expect(
      builderFollowers([
        { day: "2026-12-24", followers: 10 },
        { day: "2026-12-26", followers: 12 },
        { day: "2026-12-30", followers: 20 },
      ]),
    ).toBeNull();
  });

  it("sorts, dedupes by day and works out the change", () => {
    const f = builderFollowers([
      { day: "2026-12-30", followers: 1200 },
      { day: "2026-12-14", followers: 1000 },
      { day: "2026-12-20", followers: 1100 },
      { day: "2026-12-20", followers: 1090 },
      { day: "bad", followers: 5 },
    ])!;
    expect(f.first.day).toBe("2026-12-14");
    expect(f.latest.followers).toBe(1200);
    expect(f.change).toBe(200);
    expect(f.share).toBeCloseTo(0.2);
    expect(f.spanDays).toBe(16);
    expect(f.readings.map((r) => r.delta)).toEqual([null, 90, 110]);
  });

  it("handles drops and a zero start", () => {
    const f = builderFollowers([
      { day: "2026-12-14", followers: 0 },
      { day: "2026-12-18", followers: 3 },
      { day: "2026-12-22", followers: 2 },
    ])!;
    expect(f.share).toBeNull();
    expect(f.readings[2]?.delta).toBe(-1);
  });
});
