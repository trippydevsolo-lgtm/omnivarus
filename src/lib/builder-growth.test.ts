import { describe, expect, it } from "vitest";

import { builderGrowth, growthFromDay, GROWTH_MIN_DAYS } from "./builder-growth";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const r = (repo_id: number, taken_at: string, stars: number) => ({ repo_id, taken_at, stars });

describe("builderGrowth", () => {
  it("counts each day's last reading against the day before, today included", () => {
    const g = builderGrowth(
      [
        r(1, "2026-12-23T23:00:00Z", 100),
        r(1, "2026-12-24T10:00:00Z", 105),
        r(1, "2026-12-24T22:00:00Z", 110),
        r(1, "2026-12-25T22:00:00Z", 130),
        r(1, "2026-12-26T22:00:00Z", 131),
        r(1, "2026-12-30T11:00:00Z", 140),
      ],
      NOW,
    );
    expect(g.days.map((d) => d.day)).toEqual([
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
    ]);
    expect(g.days.map((d) => d.gained)).toEqual([10, 20, 1, null, null, null, null]);
    expect(g.days.at(-1)?.today).toBe(true);
    expect(g.total).toBe(31);
    expect(g.measuredDays).toBe(3);
    expect(g.show).toBe(true);
  });

  it("never counts a newly tracked repo's existing stars, and losses don't cancel gains", () => {
    const g = builderGrowth(
      [
        r(1, "2026-12-28T20:00:00Z", 500),
        r(1, "2026-12-29T20:00:00Z", 490),
        r(2, "2026-12-29T20:00:00Z", 9000),
        r(2, "2026-12-30T08:00:00Z", 9050),
        r(1, "2026-12-30T08:00:00Z", 495),
      ],
      NOW,
    );
    const by = Object.fromEntries(g.days.map((d) => [d.day, d]));
    expect(by["2026-12-29"]).toMatchObject({ gained: 0, repos: 1 });
    expect(by["2026-12-30"]).toMatchObject({ gained: 55, repos: 2 });
    expect(g.total).toBe(55);
    expect(g.repos).toBe(2);
  });

  it(`is hidden with fewer than ${GROWTH_MIN_DAYS} measured days`, () => {
    const g = builderGrowth(
      [
        r(1, "2026-12-28T20:00:00Z", 1),
        r(1, "2026-12-29T20:00:00Z", 2),
        r(1, "2026-12-30T08:00:00Z", 3),
      ],
      NOW,
    );
    expect(g.measuredDays).toBe(2);
    expect(g.show).toBe(false);
    expect(builderGrowth([], NOW).show).toBe(false);
  });

  it("ignores readings after now and reads from the day before the first bar", () => {
    const g = builderGrowth(
      [r(1, "2026-12-29T20:00:00Z", 10), r(1, "2026-12-30T13:00:00Z", 99)],
      NOW,
    );
    expect(g.days.at(-1)?.gained).toBeNull();
    expect(growthFromDay(NOW)).toBe("2026-12-23");
  });
});
