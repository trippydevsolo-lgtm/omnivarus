import { describe, expect, it } from "vitest";
import { sectorBreadth, type BreadthInput } from "./sector-breadth";

const row = (n: string, stars: number, v7d: number | null, m = true): BreadthInput => ({
  full_name: n,
  stars,
  v7d,
  v7d_measured: m,
});
// 1,100 stars at +10% means 100 gained in 7 days.
const even = Array.from({ length: 12 }, (_, i) => row(`o/r${i}`, 1100, 10));

describe("sectorBreadth", () => {
  it("calls evenly spread growth broad", () => {
    const b = sectorBreadth(even);
    expect(b.verdict).toBe("broad");
    expect(b.gained).toBe(1200);
    expect(b.halfBy).toBe(6);
    expect(b.grew).toBe(12);
  });
  it("calls one dominant repo a one hit", () => {
    const b = sectorBreadth([...even, row("o/big", 2400, 100)]);
    expect(b.verdict).toBe("one");
    expect(b.top[0]?.full_name).toBe("o/big");
    expect(b.halfBy).toBe(1);
  });
  it("calls three repos holding most of the gain led by a few", () => {
    const few = ["a", "b", "c"].map((n) => row(`o/${n}`, 1200, 100));
    const b = sectorBreadth([...even, ...few]);
    expect(b.verdict).toBe("few");
  });
  it("leaves unmeasured repos out and gives no verdict on a small sample", () => {
    const b = sectorBreadth([
      row("o/a", 1100, 10),
      row("o/b", 5000, 50, false),
      row("o/c", 10, null),
    ]);
    expect(b.tracked).toBe(3);
    expect(b.measured).toBe(1);
    expect(b.verdict).toBe("insufficient");
  });
  it("gives no verdict when most of the sector has no measured reading", () => {
    const unmeasured = Array.from({ length: 40 }, (_, i) => row(`u/r${i}`, 100, null, false));
    expect(sectorBreadth([...even, ...unmeasured]).verdict).toBe("insufficient");
  });
  it("doesn't let shrinking repos cancel gains", () => {
    const b = sectorBreadth([...even, row("o/down", 1000, -50)]);
    expect(b.gained).toBe(1200);
    expect(b.grew).toBe(12);
  });
  it("says quiet when nothing gained", () => {
    const b = sectorBreadth(even.map((r) => ({ ...r, v7d: 0 })));
    expect(b.verdict).toBe("quiet");
    expect(b.topShare).toBeNull();
  });
});
