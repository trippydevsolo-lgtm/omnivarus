import { describe, expect, it } from "vitest";

import { errorsByDay, offlineView, overallFrom, uptimePercent } from "@/lib/status";

describe("status page", () => {
  it("reads the monitor state in either form", () => {
    expect(overallFrom("ok")).toBe("up");
    expect(overallFrom(1)).toBe("up");
    expect(overallFrom("failed")).toBe("down");
    expect(overallFrom(2)).toBe("down");
    expect(overallFrom(undefined)).toBe("unknown");
  });

  it("works out uptime from keyed or flat summaries and skips missed windows", () => {
    expect(uptimePercent({ "11334441": { totalChecks: 288, failedChecks: 0 } })).toBe(100);
    expect(uptimePercent({ totalChecks: 200, failedChecks: 1, missedWindowChecks: 0 })).toBe(99.5);
    expect(uptimePercent({ totalChecks: 10, missedWindowChecks: 10 })).toBeNull();
    expect(uptimePercent(null)).toBeNull();
    expect(uptimePercent({ totalChecks: 3, downtimeChecks: 9 })).toBe(0);
  });

  it("sums error counts per day across groups", () => {
    const stats = {
      intervals: ["2026-12-20T00:00:00Z", "2026-12-21T00:00:00Z"],
      groups: [{ series: { "sum(quantity)": [2, 0] } }, { series: { "sum(quantity)": [1, 4] } }],
    };
    expect(errorsByDay(stats)).toEqual([
      { day: "2026-12-20", count: 3 },
      { day: "2026-12-21", count: 4 },
    ]);
    expect(errorsByDay("nope")).toEqual([]);
  });

  it("shows nothing invented when Sentry isn't connected", () => {
    const v = offlineView(new Date("2026-12-21T06:00:00Z"));
    expect(v.connected).toBe(false);
    expect(v.uptime).toEqual({ "24h": null, "7d": null, "30d": null });
    expect(v.errorsByDay).toEqual([]);
  });
});
