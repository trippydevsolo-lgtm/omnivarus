import { describe, expect, it } from "vitest";

import { DAY, daysUntil, stars } from "@/components/call-receipt";
import { QDAY_LIBRARIES } from "@/lib/qday";
import { newestScan, scanQueueHealth } from "@/lib/status";

const at = (iso: string) => Date.parse(iso);

describe("daysUntil counts UTC calendar days", () => {
  it("reads 5 days all of 23 Dec for a grade due 28 Dec 11:41", () => {
    const due = at("2026-12-21T11:41:00Z") + 7 * DAY;
    expect(daysUntil(due, at("2026-12-23T00:10:00Z"))).toBe(5);
    expect(daysUntil(due, at("2026-12-23T23:50:00Z"))).toBe(5);
  });
  it("is 1 the day before and 0 on the day, never negative", () => {
    const due = at("2026-12-28T11:41:00Z");
    expect(daysUntil(due, at("2026-12-27T20:00:00Z"))).toBe(1);
    expect(daysUntil(due, at("2026-12-28T02:00:00Z"))).toBe(0);
    expect(daysUntil(due, at("2026-12-29T02:00:00Z"))).toBe(0);
  });
});

describe("stars", () => {
  it("shows the exact count", () => {
    expect(stars(1892)).toBe("1,892");
    expect(stars(18013)).toBe("18,013");
  });
});

describe("scanQueueHealth", () => {
  const now = new Date("2026-12-23T11:00:00Z");
  const all = (iso: string) => QDAY_LIBRARIES.map((l) => ({ full_name: l.repo, scanned_at: iso }));

  it("is normal when every library was scanned within the rescan week, however quiet the job is", () => {
    expect(scanQueueHealth(all("2026-12-19T10:00:00Z"), now)).toBe("ok");
  });
  it("runs late when a library is a few hours past its rescan, stops when a day past", () => {
    expect(scanQueueHealth(all("2026-12-16T01:00:00Z"), now)).toBe("slow");
    expect(scanQueueHealth(all("2026-12-15T01:00:00Z"), now)).toBe("down");
  });
  it("keeps running late while a library has never been scanned", () => {
    expect(scanQueueHealth(all("2026-12-22T10:00:00Z").slice(1), now)).toBe("slow");
  });
  it("matches names case-insensitively", () => {
    const rows = QDAY_LIBRARIES.map((l) => ({
      full_name: l.repo.toUpperCase(),
      scanned_at: "2026-12-22T10:00:00Z",
    }));
    expect(scanQueueHealth(rows, now)).toBe("ok");
  });
  it("finds the newest scan", () => {
    expect(
      newestScan([
        { scanned_at: "2026-12-22T10:00:00Z" },
        { scanned_at: "2026-12-23T04:10:00Z" },
        { scanned_at: "2026-12-21T10:00:00Z" },
      ]),
    ).toBe("2026-12-23T04:10:00Z");
    expect(newestScan([])).toBeNull();
  });
});

describe("Q-Day list", () => {
  it("uses the libraries' current GitHub homes", () => {
    const repos = QDAY_LIBRARIES.map((l) => l.repo);
    expect(repos).toContain("tink-crypto/tink-java");
    expect(repos).toContain("googleapis/php-jwt");
    expect(repos).not.toContain("google/tink");
    expect(repos).not.toContain("firebase/php-jwt");
  });
});
