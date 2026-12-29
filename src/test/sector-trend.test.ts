import { describe, expect, it } from "vitest";

import { addDays, sectorTrend, type SectorDayRow } from "@/lib/sector-history";

const row = (day: string, sector: string, o: Partial<SectorDayRow> = {}): SectorDayRow => ({
  day,
  sector,
  repos: 10,
  stars_measured: 5,
  stars_gained: 100,
  median_growth: 1,
  median_momentum: null,
  breakout: null,
  climbing: null,
  steady: null,
  cooling: null,
  source: "backfill",
  ...o,
});

/** 14 days from 15 Dec: `early` for the first 7, `late` for the last 7. */
function fortnight(sector: string, early: Partial<SectorDayRow>, late: Partial<SectorDayRow>) {
  const out: SectorDayRow[] = [];
  for (let i = 0; i < 14; i++)
    out.push(row(addDays("2026-12-15", i), sector, i < 7 ? early : late));
  return out;
}

describe("sectorTrend", () => {
  it("compares the last 7 recorded days with the 7 before", () => {
    const t = sectorTrend(fortnight("Rust", { median_growth: 0.5 }, { median_growth: 1 }), "Rust");
    expect(t.recorded).toBe(14);
    expect(t.prev?.from).toBe("2026-12-15");
    expect(t.last?.to).toBe("2026-12-28");
    expect(t.last?.gained).toBe(700);
    expect(t.verdict).toBe("faster");
  });
  it("calls a change under 20% steady, and a drop of 20% or more slower", () => {
    expect(
      sectorTrend(fortnight("Rust", { median_growth: 1 }, { median_growth: 0.9 }), "Rust").verdict,
    ).toBe("steady");
    expect(
      sectorTrend(fortnight("Rust", { median_growth: 1 }, { median_growth: 0.8 }), "Rust").verdict,
    ).toBe("slower");
  });
  it("judges on the typical repo, so more repos gaining more stars alone isn't faster", () => {
    const t = sectorTrend(
      fortnight("Rust", { stars_gained: 100 }, { stars_gained: 300, stars_measured: 15 }),
      "Rust",
    );
    expect(t.last!.gained).toBeGreaterThan(t.prev!.gained);
    expect(t.verdict).toBe("steady");
  });
  it("calls two barely-moving weeks quiet, not a big change between tiny numbers", () => {
    expect(
      sectorTrend(fortnight("Rust", { median_growth: 0.006 }, { median_growth: 0.011 }), "Rust")
        .verdict,
    ).toBe("quiet");
    expect(
      sectorTrend(fortnight("Rust", { median_growth: 0 }, { median_growth: 0.05 }), "Rust").verdict,
    ).toBe("faster");
  });
  it("gives no verdict without 14 days, or with too few growth readings", () => {
    const short = fortnight("Rust", {}, {}).slice(3);
    expect(sectorTrend(short, "Rust").prev).toBeNull();
    expect(sectorTrend(short, "Rust").verdict).toBeNull();
    const thin = fortnight("Rust", { median_growth: null }, {});
    thin[0]!.median_growth = 1;
    expect(sectorTrend(thin, "Rust").verdict).toBeNull();
  });
  it("counts its share of every sector's stars over the last 7 days", () => {
    const all = [
      ...fortnight("Rust", {}, { stars_gained: 100 }),
      ...fortnight("Go", {}, { stars_gained: 300 }),
    ];
    expect(sectorTrend(all, "Rust").share).toBe(25);
  });
  it("leaves out days with no measured repos from the stars", () => {
    const rows = fortnight("Rust", {}, {});
    rows[13] = row("2026-12-28", "Rust", { stars_measured: 0, stars_gained: 999 });
    expect(sectorTrend(rows, "Rust").last?.gained).toBe(600);
  });
});
