import { describe, expect, it } from "vitest";

import { heroReasons, starPath, type HeroFacts } from "@/lib/hero-dossier";

const NOW = Date.parse("2026-12-18T20:00:00Z");
const base: HeroFacts = {
  stars: 1100,
  forks: 40,
  gain_24h: 580,
  v24h_measured: true,
  stars_per_day: 90,
  early_score: 82.4,
  early_conf: 71,
  early_days: 9,
  pushed_at: "2026-12-18T17:00:00Z",
};

describe("hero dossier reasons", () => {
  it("uses measured growth, the Early Signal and the last push", () => {
    expect(heroReasons(base, NOW)).toEqual([
      "+580 stars in the last 24 hours, measured",
      "Early Signal 82 of 100, confidence 71",
      "Code last pushed 3h ago",
    ]);
  });

  it("never presents an estimate as measured, and says when Early Signal is warming up", () => {
    const r = heroReasons({ ...base, v24h_measured: false, early_days: 3 }, NOW);
    expect(r[0]).toContain("warming up");
    expect(r[0]).not.toContain("measured");
    expect(r[1]).toBe("Early Signal warming up: 3 of 7 days read");
  });

  it("falls back to forks when there is no push date", () => {
    expect(heroReasons({ ...base, pushed_at: null }, NOW)[2]).toBe("40 forks so far");
  });
});

describe("hero star path", () => {
  it("needs two readings", () => {
    expect(starPath([5], 400, 90)).toBeNull();
  });
  it("runs left to right and closes the area", () => {
    const p = starPath([1, 2, 3], 400, 90)!;
    expect(p.line.startsWith("M0.0 ")).toBe(true);
    expect(p.line).toContain("L400.0 ");
    expect(p.area.endsWith("V90H0Z")).toBe(true);
  });
});
