import { describe, expect, it } from "vitest";

import { METHOD_CHANGES, PRODUCT_CHANGES } from "@/lib/changelog";
import { byMonth } from "@/lib/changelog-groups";

const e = (date: string, title: string) => ({ date, title, body: "" });

describe("changelog by month", () => {
  it("groups newest month first and keeps same-day order", () => {
    const g = byMonth([
      e("2026-11-30", "a"),
      e("2026-12-01", "b"),
      e("2026-12-19", "c"),
      e("2026-12-19", "d"),
    ]);
    expect(g.map((m) => m.key)).toEqual(["2026-12", "2026-11"]);
    expect(g[0]?.label).toBe("December 2026");
    expect(g[0]?.entries.map((x) => x.title)).toEqual(["c", "d", "b"]);
  });

  it("loses no entry", () => {
    for (const list of [PRODUCT_CHANGES, METHOD_CHANGES]) {
      expect(byMonth(list).reduce((n, m) => n + m.entries.length, 0)).toBe(list.length);
    }
  });

  it("handles an empty list", () => {
    expect(byMonth([])).toEqual([]);
  });
});
