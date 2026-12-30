import { describe, expect, it } from "vitest";

import { axisMax, barWidth, isRelative, niceCeil } from "@/components/sector-bars";
import type { SectorHeat } from "@/lib/sector-heat";

const heat = (count: number, median = 0) => ({ sector: `S${count}`, count, median }) as SectorHeat;

describe("sector chart scale", () => {
  it("keeps the rising share on a fixed 0 to 100 axis", () => {
    const h = [heat(10, 31), heat(5, 12)];
    expect(axisMax(h, "rising")).toBe(100);
  });

  it("scales momentum to the top sector, which the axis labels", () => {
    const h = [heat(10, 1.6), heat(5, 0.8)];
    expect(isRelative("median")).toBe(true);
    expect(isRelative("rising")).toBe(false);
    expect(axisMax(h, "median")).toBe(1.6);
    expect(barWidth(1.6, axisMax(h, "median"))).toBe(100);
    expect(barWidth(0.8, axisMax(h, "median"))).toBe(50);
    expect(axisMax([heat(3, 0)], "median")).toBe(1);
  });

  it("ends the count axis at a round number at or above the largest sector", () => {
    expect(axisMax([heat(212), heat(40)], "count")).toBe(250);
    expect(axisMax([heat(1000)], "count")).toBe(1000);
    expect(axisMax([heat(0)], "count")).toBe(1);
    expect(niceCeil(1.4)).toBe(2);
    expect(niceCeil(480)).toBe(500);
  });

  it("draws nothing for 0 and keeps tiny readings visible", () => {
    expect(barWidth(0, 100)).toBe(0);
    expect(barWidth(0.2, 100)).toBe(1);
    expect(barWidth(140, 100)).toBe(100);
  });
});
