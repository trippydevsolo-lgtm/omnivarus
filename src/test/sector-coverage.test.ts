import { describe, expect, it } from "vitest";

import { MISSING_COVERAGE, SECTOR_COVERAGE, sectorCoverage } from "@/lib/sector-coverage";
import { SECTOR_NAMES } from "@/lib/sectors";

describe("sector coverage", () => {
  it("has a row for every sector and none for unknown sectors", () => {
    expect(MISSING_COVERAGE).toEqual([]);
    for (const k of Object.keys(SECTOR_COVERAGE)) expect(SECTOR_NAMES).toContain(k);
  });

  it("says what isn't checked for every sector", () => {
    for (const c of Object.values(SECTOR_COVERAGE)) expect(c.notChecked.length).toBeGreaterThan(10);
  });

  it("only labels a sector deep when it names a panel and what it adds", () => {
    for (const c of Object.values(SECTOR_COVERAGE))
      if (c.level === "deep") {
        expect(c.panels.length).toBeGreaterThan(0);
        expect(c.adds).not.toBe("");
      }
  });

  it("keeps the counts the Docs and changelog state", () => {
    const n = (l: string) => Object.values(SECTOR_COVERAGE).filter((c) => c.level === l).length;
    expect([n("deep"), n("standard"), n("basic")]).toEqual([14, 11, 0]);
  });

  it("is honest about Web3 and returns nothing for repos without a sector", () => {
    // Hygiene checks only: Web3 never reads as deeper, because contracts themselves aren't audited.
    expect(sectorCoverage("Web3")?.level).toBe("standard");
    expect(sectorCoverage("Web3")?.notChecked).toMatch(/no contract audits/);
    expect(sectorCoverage(null)).toBeNull();
    expect(sectorCoverage("Not a sector")).toBeNull();
  });
});
