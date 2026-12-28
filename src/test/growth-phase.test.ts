import { describe, expect, it } from "vitest";

import { dailyGains, phaseFromGains } from "@/lib/growth-phase";

const NOW = Date.parse("2026-12-28T07:00:00Z");
const series = (start: string, levels: number[]) =>
  levels.map((stars, i) => ({
    taken_at: new Date(Date.parse(start) + i * 86_400_000 + 3_600_000 * 20).toISOString(),
    stars,
  }));

describe("growth phase", () => {
  it("reads walidboulanouar/freefall (16–25 Dec) as Cooling despite the one-day uptick", () => {
    const g = [11820, 7590, 4888, 3228, 2334, 2428, 1685, 1419, 1042, 756];
    const r = phaseFromGains(g);
    expect(r.phase).toBe("cooling");
  });
  it("keeps freefall Cooling after its 27 Dec blip, and doesn't call blood's five-day surge a Spike", () => {
    const freefall = [11820, 7590, 4888, 3228, 2334, 2428, 1685, 1419, 1042, 756, 585, 1427];
    expect(phaseFromGains(freefall)).toMatchObject({
      phase: "cooling",
      detail: { from: 1419, to: 756 },
    });
    const blood = [217, 197, 125, 98, 90, 146, 68, 738, 3688, 2388, 1934, 2094, 2458];
    expect(phaseFromGains(blood).phase).not.toBe("spike");
  });
  it("a single uptick after a slide stays Cooling, not Second wind", () => {
    expect(phaseFromGains([1000, 800, 600, 400, 300, 450]).phase).toBe("cooling");
  });
  it("two rises in a row after cooling is Second wind", () => {
    expect(phaseFromGains([1000, 700, 400, 250, 200, 350, 600]).phase).toBe("second-wind");
  });
  it("a jump to 3× the usual day is a Spike", () => {
    expect(phaseFromGains([100, 90, 110, 100, 95, 400]).phase).toBe("spike");
  });
  it("a flat week is Steady", () => {
    expect(phaseFromGains([100, 110, 95, 105, 100, 98, 102]).phase).toBe("steady");
  });
  it("shows no phase with too few days or too few stars, and says which", () => {
    expect(phaseFromGains([500, 400, 300])).toMatchObject({
      phase: null,
      reason: "few-days",
      have: 3,
    });
    expect(phaseFromGains([1, 2, 0, 3, 1, 2, 1])).toMatchObject({
      phase: null,
      reason: "few-stars",
    });
    expect(phaseFromGains([100, 300, 80, 250, 120, 200]).phase).toBeNull();
  });
  it("uses each day's highest reading, skips today and stops at a gap day", () => {
    const pts = [
      ...series("2026-12-20T00:00:00Z", [100, 150, 200]),
      { taken_at: "2026-12-21T03:00:00Z", stars: 120 },
      ...series("2026-12-24T00:00:00Z", [400, 460, 530, 600]),
      { taken_at: "2026-12-28T05:00:00Z", stars: 9999 },
    ];
    expect(dailyGains(pts, NOW)).toEqual([60, 70, 70]);
  });
});
