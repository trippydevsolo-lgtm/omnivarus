import { describe, expect, it } from "vitest";

import {
  errorsByDay,
  freshness,
  githubHeadroom,
  offlineView,
  overallFrom,
  responseTimes,
  uptimeDays,
  uptimePercent,
} from "@/lib/status";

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

  it("paints 90 days and leaves unmeasured days grey", () => {
    const now = new Date("2026-12-22T20:00:00Z");
    const stats = {
      "11334441": [
        [Date.parse("2026-12-20T00:00:00Z") / 1000, { success: 288, failure: 0 }],
        [Date.parse("2026-12-21T00:00:00Z") / 1000, { success: 280, failure: 8 }],
        ["2026-12-22T00:00:00Z", { success: 10, failure: 230 }],
        [Date.parse("2026-12-19T00:00:00Z") / 1000, { success: 0, failure: 0, missed_window: 5 }],
      ],
    };
    const days = uptimeDays(stats, now);
    expect(days).toHaveLength(90);
    expect(days[89]).toMatchObject({ day: "2026-12-22", state: "down" });
    expect(days[88]).toMatchObject({ day: "2026-12-21", state: "partial", pct: 97.22 });
    expect(days[87]).toMatchObject({ day: "2026-12-20", state: "up", pct: 100 });
    expect(days[86]).toMatchObject({ day: "2026-12-19", state: "none", pct: null });
    expect(days[0]?.state).toBe("none");
    expect(uptimeDays(null, now).every((d) => d.state === "none")).toBe(true);
  });

  it("reads answer times from passing checks only", () => {
    const r = responseTimes([
      { timestamp: "2026-12-22T19:51:47Z", checkStatus: "success", durationMs: 4331 },
      { timestamp: "2026-12-22T19:56:47Z", checkStatus: "success", durationMs: 2310 },
      { time: "2026-12-22T20:01:47Z", status: "success", durationMs: 3162 },
      { timestamp: "2026-12-22T20:03:00Z", checkStatus: "failure", durationMs: 10000 },
    ]);
    expect(r).toEqual({ p50: 3162, p95: 4331, checks: 3, recent: [4331, 2310, 3162] });
    expect(responseTimes({ data: [] })).toBeNull();
    expect(responseTimes(undefined)).toBeNull();
  });

  it("calls a job late, then stopped, by how old its last run is", () => {
    const now = new Date("2026-12-22T20:00:00Z");
    expect(freshness("2026-12-22T19:25:00Z", "data", now)).toBe("ok");
    expect(freshness("2026-12-22T16:00:00Z", "data", now)).toBe("slow");
    expect(freshness("2026-12-22T10:00:00Z", "data", now)).toBe("down");
    expect(freshness("2026-12-22T01:51:00Z", "record", now)).toBe("ok");
    expect(freshness(null, "scans", now)).toBe("unknown");
  });

  it("gives one GitHub headroom share, never the raw counts", () => {
    expect(
      githubHeadroom([
        { limit: 5000, remaining: 4000 },
        { limit: 30, remaining: 30 },
      ]),
    ).toEqual({ health: "ok", headroom: 80 });
    expect(githubHeadroom([{ limit: 5000, remaining: 500 }]).health).toBe("slow");
    expect(githubHeadroom([{ limit: 5000, remaining: 0 }]).health).toBe("down");
    expect(githubHeadroom([])).toEqual({ health: "unknown", headroom: null });
  });
});
