import { describe, expect, it } from "vitest";

import { builderSectorRank, mainSector, type RankRepoIn } from "./builder-sector-rank";

const r = (owner: string, stars: number, v7d: number | null, sector = "DevTools"): RankRepoIn => ({
  owner,
  sector,
  stars,
  v7d,
  v7d_measured: v7d !== null,
});

describe("mainSector", () => {
  it("picks the sector with most repos, then most stars, never Uncatalogued", () => {
    expect(
      mainSector([r("a", 1, null, "Uncatalogued"), r("a", 1, null, "Uncatalogued")]),
    ).toBeNull();
    expect(
      mainSector([
        r("a", 5, null, "AI"),
        r("a", 9, null, "DevTools"),
        r("a", 1, null, "Uncatalogued"),
      ]),
    ).toBe("DevTools");
    expect(
      mainSector([r("a", 5, null, "AI"), r("a", 1, null, "Web"), r("a", 1, null, "Web")]),
    ).toBe("Web");
  });
});

describe("builderSectorRank", () => {
  it("ranks by summed stars and measured gain with ties sharing a rank", () => {
    // v7d is a percent: 50 stars after +25% is 10 gained; 200 after +5% is 10; 100 after +100% is 50.
    const rows = [
      r("me", 50, 25),
      r("Me", 50, null),
      r("x", 200, 5),
      r("y", 100, 100),
      r("z", 10, null),
    ];
    const k = builderSectorRank("ME", "DevTools", rows)!;
    expect(k).toMatchObject({ repos: 2, builders: 4, stars: { rank: 2, value: 100 } });
    // y ties on stars at 100 but the rank is shared; me and x tie on gain at 10 and share #2.
    expect(k.gain).toEqual({ rank: 2, of: 3, value: 10 });
  });

  it("turns the stored 7-day percent into stars, never adds percents", () => {
    // anomalyco's Rust repos on 30 Dec 2026: the bug showed +72.39 (summed percents).
    const k = builderSectorRank("a", "DevTools", [
      r("a", 237_893, 1.00241156191091),
      r("a", 15_444, 8.8755727881565),
      r("a", 2_197, 39.2268694550063),
      r("a", 1_779, 23.2848232848233),
    ])!;
    expect(k.gain!.value).toBeGreaterThan(4_500);
    expect(k.gain!.value).toBeLessThan(4_650);
    // A drop counts as no gain, not a negative one.
    expect(builderSectorRank("a", "DevTools", [r("a", 100, -20)])!.gain!.value).toBe(0);
  });

  it("has no gain rank without a measured reading, and is null when absent", () => {
    expect(builderSectorRank("me", "DevTools", [r("me", 5, null), r("x", 1, 3)])!.gain).toBeNull();
    expect(builderSectorRank("me", "DevTools", [r("x", 1, 3)])).toBeNull();
  });
});
