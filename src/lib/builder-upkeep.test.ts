import { describe, expect, it } from "vitest";

import { builderUpkeep } from "./builder-upkeep";

const now = Date.parse("2026-12-30T12:00:00Z");
const ago = (d: number) => new Date(now - d * 86_400_000).toISOString();

describe("builderUpkeep", () => {
  it("is null without repos", () => {
    expect(builderUpkeep([], now)).toBeNull();
  });

  it("counts pushes within 30 and 90 days, inclusive", () => {
    const u = builderUpkeep(
      [
        { full_name: "a/new", pushed_at: ago(2) },
        { full_name: "a/month", pushed_at: ago(30) },
        { full_name: "a/quarter", pushed_at: ago(90) },
        { full_name: "a/old", pushed_at: ago(400), archived: true },
      ],
      now,
    )!;
    expect(u.pushed30).toBe(2);
    expect(u.pushed90).toBe(3);
    expect(u.archived).toBe(1);
    expect(u.rows.map((r) => r.full_name)).toEqual(["a/new", "a/month", "a/quarter", "a/old"]);
  });

  it("leaves repos without a push date out of the counts and lists them last", () => {
    const u = builderUpkeep(
      [
        { full_name: "a/none", pushed_at: null },
        { full_name: "a/bad", pushed_at: "not a date" },
        { full_name: "a/x", pushed_at: ago(5) },
      ],
      now,
    )!;
    expect(u.known).toBe(1);
    expect(u.pushed30).toBe(1);
    expect(u.rows[0]!.full_name).toBe("a/x");
    expect(u.rows.slice(1).every((r) => r.days === null)).toBe(true);
  });

  it("never gives a negative age for a push stamped after the reading", () => {
    const u = builderUpkeep([{ full_name: "a/x", pushed_at: ago(-1) }], now)!;
    expect(u.rows[0]!.days).toBe(0);
  });
});
