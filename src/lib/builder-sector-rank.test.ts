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
    const rows = [
      r("me", 50, 10),
      r("Me", 50, null),
      r("x", 200, 5),
      r("y", 100, 10),
      r("z", 10, null),
    ];
    const k = builderSectorRank("ME", "DevTools", rows)!;
    expect(k).toMatchObject({ repos: 2, builders: 4, stars: { rank: 2, value: 100 } });
    // y ties on stars at 100 but the rank is shared.
    expect(k.gain).toEqual({ rank: 1, of: 3, value: 10 });
  });

  it("has no gain rank without a measured reading, and is null when absent", () => {
    expect(builderSectorRank("me", "DevTools", [r("me", 5, null), r("x", 1, 3)])!.gain).toBeNull();
    expect(builderSectorRank("me", "DevTools", [r("x", 1, 3)])).toBeNull();
  });
});
