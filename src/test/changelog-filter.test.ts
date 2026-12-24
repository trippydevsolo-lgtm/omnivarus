import { describe, expect, it } from "vitest";

import { METHOD_CHANGES, PRODUCT_CHANGES, type ChangeEntry } from "@/lib/changelog";
import { byDay, changelogPage, filterChanges, topicCounts, topicsOf } from "@/lib/changelog-filter";

const e = (date: string, title: string, body = ""): ChangeEntry => ({ date, title, body });
const list = [
  e("2026-12-20", "Compare share link"),
  e("2026-12-22", "Calls get receipts", "Each call has a receipt."),
  e("2026-12-22", "Faster Builders page", "Builders loads in 0.3s."),
  e("2026-12-21", "Weird thing"),
];

describe("changelog filters", () => {
  it("tags topics from words, Other when nothing matches", () => {
    expect(topicsOf(list[1]!)).toContain("calls");
    expect(topicsOf(list[2]!)).toEqual(expect.arrayContaining(["builders", "speed"]));
    expect(topicsOf(list[3]!)).toEqual(["other"]);
  });
  it("sorts by day and keeps one day's written order", () => {
    expect(filterChanges(list, {}).map((x) => x.title)).toEqual([
      "Calls get receipts",
      "Faster Builders page",
      "Weird thing",
      "Compare share link",
    ]);
    expect(filterChanges(list, { sort: "oldest" })[0]?.title).toBe("Compare share link");
  });
  it("searches every word and filters by topic", () => {
    expect(filterChanges(list, { q: "builders 0.3s" })).toHaveLength(1);
    expect(filterChanges(list, { q: "nothing-like-this" })).toHaveLength(0);
    expect(filterChanges(list, { topic: "tools" }).map((x) => x.title)).toEqual([
      "Compare share link",
    ]);
  });
  it("groups days and pages", () => {
    expect(byDay(filterChanges(list, {})).map((d) => d.entries.length)).toEqual([2, 1, 1]);
    const p = changelogPage([1, 2, 3, 4, 5], 9, 2);
    expect(p).toMatchObject({ page: 3, pages: 3, rows: [5], from: 4 });
  });
  it("gives every real entry a topic", () => {
    const all = [...PRODUCT_CHANGES, ...METHOD_CHANGES];
    const counts = topicCounts(all);
    expect(counts.other).toBeLessThan(all.length * 0.15);
  });
});
