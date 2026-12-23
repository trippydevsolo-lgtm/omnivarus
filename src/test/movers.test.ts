import { describe, expect, it } from "vitest";

import { callMarker, callNumbers, moverSectors, rankMovers } from "@/lib/movers";

const row = (
  id: number,
  stars: number,
  v7d: number,
  extra: Partial<{ sector: string; measured: boolean }> = {},
) => ({
  id,
  full_name: `o/r${id}`,
  sector: extra.sector ?? "Rust",
  stars,
  v7d,
  v7d_measured: extra.measured ?? true,
});

describe("rankMovers", () => {
  it("sorts by % growth or flips to lowest first without dropping anyone", () => {
    const rows = [row(1, 30, 200), row(2, 1100, 10), row(3, 500, 25)];
    expect(rankMovers(rows, new Map(), { sort: "pct" }).map((r) => r.id)).toEqual([1, 3, 2]);
    expect(rankMovers(rows, new Map()).map((r) => r.id)).toEqual([3, 2, 1]);
    expect(rankMovers(rows, new Map(), { asc: true }).map((r) => r.id)).toEqual([1, 2, 3]);
    expect(rankMovers(rows, new Map(), { sort: "pct", asc: true }).map((r) => r.id)).toEqual([
      2, 3, 1,
    ]);
  });

  it("ranks by real stars gained, not percentage", () => {
    // 1,100 stars at +10% gained 100; 30 stars at +200% gained 20.
    const out = rankMovers([row(1, 30, 200), row(2, 1100, 10)], new Map());
    expect(out.map((r) => r.id)).toEqual([2, 1]);
    expect(out[0]!.gain7d).toBe(100);
    expect(out[0]!.starsWeekAgo).toBe(1000);
  });

  it("leaves out estimated weeks and repos with no gain", () => {
    const out = rankMovers(
      [row(1, 500, 50, { measured: false }), row(2, 500, 0), row(3, 500, -5)],
      new Map(),
    );
    expect(out).toEqual([]);
  });

  it("filters by sector, caps the list and tags Calls", () => {
    const rows = [row(1, 200, 100, { sector: "Go" }), row(2, 400, 100), row(3, 300, 100)];
    const out = rankMovers(rows, new Map([[3, 2]]), { sector: "Rust", limit: 1 });
    expect(out.map((r) => [r.id, r.callN])).toEqual([[2, null]]);
    expect(rankMovers(rows, new Map([[3, 2]]))[1]!.callN).toBe(2);
  });

  it("breaks ties the same way every time", () => {
    const a = rankMovers([row(2, 200, 100), row(1, 200, 100)], new Map());
    expect(a.map((r) => r.id)).toEqual([1, 2]);
  });
});

describe("moverSectors", () => {
  it("counts only sectors with a measured gain, busiest first", () => {
    const out = moverSectors([
      row(1, 200, 100, { sector: "Go" }),
      row(2, 200, 100, { sector: "Rust" }),
      row(3, 200, 100, { sector: "Rust" }),
      row(4, 200, 100, { sector: "AI", measured: false }),
    ]);
    expect(out).toEqual([
      { sector: "Rust", count: 2 },
      { sector: "Go", count: 1 },
    ]);
  });
});

describe("callNumbers", () => {
  it("numbers Calls by time then id, like /calls/<n>", () => {
    const m = callNumbers([
      { id: 9, repo_id: 20, called_at: "2026-12-23T05:25:00Z" },
      { id: 4, repo_id: 10, called_at: "2026-12-21T11:41:00Z" },
    ]);
    expect(m.get(10)).toBe(1);
    expect(m.get(20)).toBe(2);
  });
});

describe("callMarker", () => {
  it("puts the +10% bar and the 7-day grade time on the Call", () => {
    const m = callMarker({ called_at: "2026-12-21T11:41:00Z", stars_at_call: 18013 }, 0.1);
    expect(m.bar).toBe(19815);
    expect(new Date(m.gradeAt).toISOString()).toBe("2026-12-28T11:41:00.000Z");
  });
});
