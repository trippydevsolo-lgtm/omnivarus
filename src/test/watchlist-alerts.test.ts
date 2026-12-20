import { describe, expect, it } from "vitest";

import { alertsOf, diffSnapshot, isAlert, takeSnapshot } from "@/lib/watchlist-diff";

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

describe("watchlist alerts", () => {
  it("star and momentum moves alone are not alerts", () => {
    const snap = takeSnapshot([base]);
    const changes = diffSnapshot(snap, [{ ...base, stars: 900 }]);
    expect(changes).toHaveLength(1);
    expect(alertsOf(changes)).toEqual([]);
  });

  it("a repo new on the list is not an alert", () => {
    const snap = takeSnapshot([]);
    const changes = diffSnapshot(snap, [base]);
    expect(changes[0]!.isNew).toBe(true);
    expect(isAlert(changes[0]!)).toBe(false);
    expect(alertsOf(changes)).toEqual([]);
  });

  it("flagged comes before other label changes", () => {
    const b = { ...base, full_name: "b/two" };
    const snap = takeSnapshot([base, b]);
    const changes = diffSnapshot(snap, [
      { ...base, momentum: 40, v24h: 500, v7d: 900 },
      { ...b, flagged: true },
    ]);
    const alerts = alertsOf(changes);
    expect(alerts.length).toBeGreaterThanOrEqual(1);
    expect(alerts[0]!.full_name).toBe("b/two");
    expect(alerts[0]!.labelTo).toBe("FLAGGED");
    expect(alerts.every(isAlert)).toBe(true);
  });
});
