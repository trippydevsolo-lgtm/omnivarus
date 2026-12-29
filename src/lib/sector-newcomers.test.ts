import { describe, expect, it } from "vitest";
import { sectorNewcomers, type NewcomerInput } from "./sector-newcomers";

const NOW = Date.parse("2026-12-30T00:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
// 1,100 stars at +10% means 100 gained in 7 days.
const row = (
  n: string,
  created: number,
  stars = 1100,
  v7d: number | null = 10,
  m = true,
): NewcomerInput => ({
  full_name: n,
  stars,
  v7d,
  v7d_measured: m,
  repo_created_at: daysAgo(created),
});
const old = (k: number) => Array.from({ length: k }, (_, i) => row(`old/r${i}`, 400));
const young = (k: number, stars = 1100) =>
  Array.from({ length: k }, (_, i) => row(`new/r${i}`, 30, stars));

describe("sectorNewcomers", () => {
  it("calls newcomers with half the gain winning", () => {
    const n = sectorNewcomers([...old(8), ...young(4, 2200)], NOW);
    expect(n.newMeasured).toBe(4);
    expect(n.gained).toBe(1600);
    expect(n.newGained).toBe(800);
    expect(n.verdict).toBe("winning");
  });
  it("calls a big share for few repos punching above", () => {
    // 3 of 15 measured repos (20%) bring 900 of 2,100 stars (43%).
    const n = sectorNewcomers([...old(12), ...young(3, 3300)], NOW);
    expect(n.repoShare).toBeCloseTo(0.2);
    expect(n.gainShare).toBeCloseTo(900 / 2100);
    expect(n.verdict).toBe("above");
  });
  it("calls a fair share in line", () => {
    expect(sectorNewcomers([...old(12), ...young(4)], NOW).verdict).toBe("inLine");
  });
  it("calls a small share for many repos behind", () => {
    const n = sectorNewcomers([...old(8), ...young(6, 110)], NOW);
    expect(n.verdict).toBe("behind");
  });
  it("says none, or too few, without a verdict on newcomers", () => {
    expect(sectorNewcomers(old(12), NOW).verdict).toBe("none");
    expect(sectorNewcomers([...old(12), ...young(2, 9000)], NOW).verdict).toBe("fewNew");
  });
  it("counts a repo as new only inside 90 days, and skips unknown dates", () => {
    const n = sectorNewcomers(
      [
        ...old(10),
        row("o/edge", 89),
        row("o/out", 90),
        { ...row("o/x", 1), repo_created_at: null },
      ],
      NOW,
    );
    expect(n.newTracked).toBe(1);
    expect(n.top[0]).toEqual({ full_name: "o/edge", gained: 100, days: 89 });
  });
  it("leaves unmeasured repos out and needs enough measured", () => {
    const n = sectorNewcomers([...young(3), ...old(2), row("o/u", 10, 100, null, false)], NOW);
    expect(n.tracked).toBe(6);
    expect(n.newTracked).toBe(4);
    expect(n.measured).toBe(5);
    expect(n.verdict).toBe("insufficient");
  });
  it("says quiet when nothing gained, and names the top newcomer's share", () => {
    expect(
      sectorNewcomers(
        old(12).map((r) => ({ ...r, v7d: 0 })),
        NOW,
      ).verdict,
    ).toBe("quiet");
    const n = sectorNewcomers([...old(8), row("new/a", 5, 3000, 200), ...young(2)], NOW);
    expect(n.topNewShare).toBeCloseTo(2000 / 2200);
  });
});
