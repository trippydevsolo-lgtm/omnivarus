import { describe, expect, it } from "vitest";

import {
  BACKUP_TABLES,
  copiesToRemove,
  dayWindow,
  backupTable,
  planParts,
  toCsv,
} from "@/lib/drive-backup";

const weekly = (start: string, n: number) =>
  Array.from({ length: n }, (_, i) =>
    new Date(Date.parse(`${start}T00:00:00Z`) + i * 7 * 86_400_000).toISOString().slice(0, 10),
  );

describe("weekly Drive backup", () => {
  it("copies the seven long-term tables and never the hourly readings", () => {
    expect(BACKUP_TABLES.map((t) => t.table)).toEqual([
      "repo_daily",
      "early_daily",
      "early_history",
      "calls",
      "sector_daily",
      "evidence_daily",
      "rising_daily",
    ]);
  });

  it("keeps the 8 newest copies", () => {
    const days = weekly("2027-01-03", 8);
    expect(copiesToRemove(days)).toEqual([]);
  });

  it("keeps the first copy of each month for good and removes the other older ones", () => {
    const days = weekly("2027-01-03", 20); // 3 Jan to 16 May 2027
    const removed = copiesToRemove(days);
    const kept = days.filter((d) => !removed.includes(d));
    expect(kept.slice(-8)).toEqual(days.slice(-8));
    // First copies of January, February and March are older than the newest 8 and stay.
    expect(kept).toContain("2027-01-03");
    expect(kept).toContain("2027-02-07");
    expect(kept).toContain("2027-03-07");
    expect(removed).toContain("2027-01-10");
    expect(removed).toContain("2027-02-14");
    expect(kept.length).toBe(8 + 3);
  });

  it("never removes a folder whose day it cannot read", () => {
    expect(copiesToRemove(["", "holiday photos", ...weekly("2027-01-03", 12)])).not.toContain("");
    expect(copiesToRemove(["holiday photos", ...weekly("2027-01-03", 12)])).not.toContain(
      "holiday photos",
    );
  });

  it("copies finished UTC days only, and only the days early_history still holds", () => {
    expect(dayWindow(backupTable("repo_daily"), "2026-12-30")).toEqual({
      from: null,
      before: "2026-12-30",
    });
    expect(dayWindow(backupTable("early_history"), "2026-12-30")).toEqual({
      from: "2026-11-16",
      before: "2026-12-30",
    });
    expect(dayWindow(backupTable("calls"), "2026-12-30")).toEqual({ from: null, before: null });
  });

  it("gives one file per table until it passes 50,000 rows", () => {
    expect(planParts("calls", 0).map((p) => p.file)).toEqual(["calls.csv.gz"]);
    expect(planParts("repo_daily", 50_000).map((p) => p.file)).toEqual(["repo_daily.csv.gz"]);
    const parts = planParts("repo_daily", 120_001);
    expect(parts.map((p) => p.file)).toEqual([
      "repo_daily.part-001.csv.gz",
      "repo_daily.part-002.csv.gz",
      "repo_daily.part-003.csv.gz",
    ]);
    expect(parts.map((p) => p.offset)).toEqual([0, 50_000, 100_000]);
  });

  it("writes CSV that survives commas, quotes, new lines, nulls and JSON", () => {
    expect(
      toCsv(
        ["a", "b", "c"],
        [
          { a: 1, b: 'Cloud, "Infra"', c: null },
          { a: false, b: "two\nlines", c: { p: [1, 2] } },
        ],
      ),
    ).toBe('a,b,c\n1,"Cloud, ""Infra""",\nfalse,"two\nlines","{""p"":[1,2]}"\n');
  });
});
