import { describe, expect, it } from "vitest";

import { QDAY_LIBRARIES, groupReadiness, nextToScan, rankBoard } from "@/lib/qday";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 14);

describe("Q-Day scan queue", () => {
  it("lists each library once", () => {
    const names = QDAY_LIBRARIES.map((l) => l.repo.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
  it("skips libraries read in the last 7 days and rescans older ones", () => {
    const all = new Map(QDAY_LIBRARIES.map((l) => [l.repo.toLowerCase(), now - 2 * DAY]));
    expect(nextToScan(all, now, 0)).toBeNull();
    all.set("panva/jose", now - 8 * DAY);
    expect(nextToScan(all, now, 5)).toBe("panva/jose");
  });
  it("rotates, so one library that cannot be scanned does not block the rest", () => {
    const none = new Map<string, number>();
    expect(nextToScan(none, now, 0)).not.toBe(nextToScan(none, now, 1));
  });
});

describe("Q-Day leaderboard", () => {
  it("ranks by score, then scanned libraries without a score, then the queue", () => {
    const rows = [
      { repo: "a/queued", score: null, scannedAt: null },
      { repo: "b/none", score: null, scannedAt: "2026-12-14" },
      { repo: "c/low", score: 40, scannedAt: "2026-12-14" },
      { repo: "d/high", score: 90, scannedAt: "2026-12-14" },
    ];
    expect(rankBoard(rows).map((r) => r.repo)).toEqual(["d/high", "c/low", "b/none", "a/queued"]);
  });
  it("puts the lowest scores first without lifting unscanned libraries to the top", () => {
    const rows = [
      { repo: "a/queued", score: null, scannedAt: null },
      { repo: "b/none", score: null, scannedAt: "2026-12-14" },
      { repo: "c/low", score: 40, scannedAt: "2026-12-14" },
      { repo: "d/high", score: 90, scannedAt: "2026-12-14" },
    ];
    expect(rankBoard(rows, true).map((r) => r.repo)).toEqual([
      "c/low",
      "d/high",
      "b/none",
      "a/queued",
    ]);
  });
  it("averages a group only from three scored libraries", () => {
    const out = groupReadiness([
      { key: "Rust", score: 90 },
      { key: "Rust", score: 60 },
      { key: "Rust", score: 30 },
      { key: "Rust", score: null },
      { key: "Go", score: 80 },
      { key: "Go", score: 70 },
    ]);
    expect(out).toEqual([
      { key: "Rust", scored: 3, average: 60 },
      { key: "Go", scored: 2, average: null },
    ]);
  });
});
