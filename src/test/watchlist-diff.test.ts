import { describe, expect, it } from "vitest";

import { diffSnapshot, parseSnapshot, takeSnapshot } from "@/lib/watchlist-diff";

const base = {
  full_name: "a/one",
  stars: 100,
  momentum: 2,
  v1h: 0,
  v1h_measured: true,
  v24h: 1,
  v24h_measured: true,
  v7d: 2,
  v7d_measured: true,
  early_score: null as number | null,
  early_prev: null as number | null,
  early_days: 2,
  early_conf: null as number | null,
};

describe("watchlist since your last visit", () => {
  it("reports nothing when nothing moved", () => {
    const snap = takeSnapshot([base]);
    expect(diffSnapshot(snap, [base])).toEqual([]);
  });

  it("ignores momentum noise but reports star changes", () => {
    const snap = takeSnapshot([base]);
    expect(diffSnapshot(snap, [{ ...base, momentum: 2.5 }])).toEqual([]);
    const c = diffSnapshot(snap, [{ ...base, stars: 130 }])[0]!;
    expect(c.starsDelta).toBe(30);
  });

  it("reports label changes and sorts them first", () => {
    const other = { ...base, full_name: "b/two" };
    const snap = takeSnapshot([base, other]);
    const out = diffSnapshot(snap, [
      { ...base, stars: 900 },
      { ...other, momentum: 8 },
    ]);
    expect(out[0]!.full_name).toBe("b/two");
    expect(out[0]!.labelFrom).toBe("STEADY");
    expect(out[0]!.labelTo).toBe("CLIMBING");
  });

  it("marks repos added since the snapshot as new", () => {
    const snap = takeSnapshot([]);
    const c = diffSnapshot(snap, [base])[0]!;
    expect(c.isNew).toBe(true);
  });

  it("matches names without caring about case", () => {
    const snap = takeSnapshot([base]);
    expect(diffSnapshot(snap, [{ ...base, full_name: "A/One" }])).toEqual([]);
  });

  it("reports Early Signal leaving warm-up", () => {
    const snap = takeSnapshot([base]);
    const c = diffSnapshot(snap, [{ ...base, early_score: 55, early_days: 8, early_conf: 60 }])[0]!;
    expect(c.earlyFrom).toBeNull();
    expect(c.earlyTo).toBe(55);
  });

  it("rejects malformed snapshots", () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot("not json")).toBeNull();
    expect(parseSnapshot('{"v":2,"at":"2026-12-18T00:00:00Z","repos":{}}')).toBeNull();
    expect(parseSnapshot('{"v":1,"at":"nope","repos":{}}')).toBeNull();
    expect(parseSnapshot(JSON.stringify(takeSnapshot([base])))).not.toBeNull();
  });
});
