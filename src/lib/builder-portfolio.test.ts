import { describe, expect, it } from "vitest";

import { builderConcentration, sectorFootprint } from "./builder-portfolio";

const r = (full_name: string, sector: string, stars: number, v7d: number | null, m = true) => ({
  full_name,
  sector,
  stars,
  v7d,
  v7d_measured: m,
});

describe("builderConcentration", () => {
  it("needs 3 measured repos before giving a figure", () => {
    const c = builderConcentration([r("a/x", "AI", 1100, 10), r("a/y", "AI", 500, 0)]);
    expect(c.verdict).toBe("insufficient");
    expect(c.measured).toBe(2);
  });

  it("leaves unmeasured repos out instead of guessing", () => {
    const c = builderConcentration([
      r("a/x", "AI", 1100, 10),
      r("a/y", "AI", 500, 50, false),
      r("a/z", "AI", 300, null),
      r("a/w", "AI", 200, 0),
    ]);
    expect(c.measured).toBe(2);
    expect(c.verdict).toBe("insufficient");
  });

  it("calls it one repo when the top repo brings half the gain or more", () => {
    // 1100 at +10% gained 100; 210 at +5% gained 10; 105 at +5% gained 5.
    const c = builderConcentration([
      r("a/y", "AI", 210, 5),
      r("a/x", "AI", 1100, 10),
      r("a/z", "Web", 105, 5),
    ]);
    expect(c.verdict).toBe("one");
    expect(c.top).toEqual({ full_name: "a/x", gained: 100 });
    expect(c.gained).toBe(115);
    expect(c.topShare).toBeCloseTo(100 / 115);
  });

  it("is spread when no repo brings half, and quiet with no gain", () => {
    const spread = builderConcentration([
      r("a/x", "AI", 1100, 10),
      r("a/y", "AI", 1100, 10),
      r("a/z", "AI", 1100, 10),
    ]);
    expect(spread.verdict).toBe("spread");
    const quiet = builderConcentration([
      r("a/x", "AI", 100, 0),
      r("a/y", "AI", 100, -5),
      r("a/z", "AI", 100, 0),
    ]);
    expect(quiet.verdict).toBe("quiet");
    expect(quiet.top).toBeNull();
  });
});

describe("sectorFootprint", () => {
  it("groups by sector, most repos then most stars, counting gains only where measured", () => {
    const rows = sectorFootprint([
      r("a/x", "Web", 5000, 10),
      r("a/y", "AI", 100, 10),
      r("a/z", "AI", 1100, 10),
      r("a/w", "DevTools", 9000, 5, false),
    ]);
    expect(rows.map((x) => x.sector)).toEqual(["AI", "DevTools", "Web"]);
    expect(rows[0]).toMatchObject({ repos: 2, stars: 1200, measured: 2, gained: 109 });
    expect(rows[1]).toMatchObject({ repos: 1, measured: 0, gained: 0 });
  });
});
