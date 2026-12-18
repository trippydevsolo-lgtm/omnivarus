import { describe, expect, it } from "vitest";

import { clampPage, pageItems, parsePage } from "@/lib/pager";

describe("pager", () => {
  it("lists every page when there are few", () => {
    expect(pageItems(1, 1)).toEqual([1]);
    expect(pageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it("keeps first, last and a window around the current page", () => {
    expect(pageItems(15, 42)).toEqual([1, "gap", 14, 15, 16, "gap", 42]);
  });
  it("keeps the same width near the ends", () => {
    expect(pageItems(1, 42)).toEqual([1, 2, 3, 4, 5, "gap", 42]);
    expect(pageItems(42, 42)).toEqual([1, "gap", 38, 39, 40, 41, 42]);
    expect(pageItems(3, 42)).toEqual([1, 2, 3, 4, 5, "gap", 42]);
  });
  it("never shows a page twice or out of range", () => {
    for (let total = 1; total <= 60; total++)
      for (let cur = 1; cur <= total; cur++) {
        const nums = pageItems(cur, total).filter((x): x is number => x !== "gap");
        expect(new Set(nums).size).toBe(nums.length);
        expect(nums).toContain(cur);
        expect(Math.min(...nums)).toBe(1);
        expect(Math.max(...nums)).toBe(total);
        expect(pageItems(cur, total).length).toBeLessThanOrEqual(9);
      }
  });
  it("parses typed pages and clamps them", () => {
    expect(parsePage("12", 42)).toBe(12);
    expect(parsePage(" 999 ", 42)).toBe(42);
    expect(parsePage("0", 42)).toBe(1);
    expect(parsePage("abc", 42)).toBeNull();
    expect(parsePage("", 42)).toBeNull();
    expect(clampPage(5, 0)).toBe(1);
  });
});
