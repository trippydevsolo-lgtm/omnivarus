import { describe, expect, it } from "vitest";
import { QDAY_LIBRARIES } from "@/lib/qday";
import { daysToRecord } from "@/lib/sector-history";
import { scansDue } from "@/lib/status";

describe("daysToRecord", () => {
  const now = Date.parse("2026-12-29T19:30:00Z");
  it("counts the closed days still missing, from the day after the first reading", () => {
    const got = new Set(["2026-12-15", "2026-12-16", "2026-12-17"]);
    expect(daysToRecord(got, "2026-12-14", now)).toBe(11);
  });
  it("is 0 once every day through yesterday is in, or with no readings", () => {
    const all = new Set<string>();
    for (let d = 15; d <= 28; d++) all.add(`2026-12-${d}`);
    expect(daysToRecord(all, "2026-12-14", now)).toBe(0);
    expect(daysToRecord(new Set(), null, now)).toBe(0);
  });
});

describe("scansDue", () => {
  const now = new Date("2026-12-29T19:30:00Z");
  it("counts libraries never scanned or past their weekly rescan", () => {
    const fresh = QDAY_LIBRARIES.map((l) => ({
      full_name: l.repo,
      scanned_at: "2026-12-28T00:00:00Z",
    }));
    expect(scansDue(fresh, now)).toBe(0);
    const old = fresh.map((r, i) => (i < 3 ? { ...r, scanned_at: "2026-12-21T00:00:00Z" } : r));
    expect(scansDue(old, now)).toBe(3);
    expect(scansDue(fresh.slice(2), now)).toBe(2);
  });
});
