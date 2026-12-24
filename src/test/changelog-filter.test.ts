import { describe, expect, it } from "vitest";

import { METHOD_CHANGES, PRODUCT_CHANGES, type ChangeEntry } from "@/lib/changelog";
import {
  byDay,
  changelogPage,
  changelogSearch,
  dateWindow,
  filterChanges,
  monthsOf,
  topicCounts,
  topicsOf,
} from "@/lib/changelog-filter";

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

describe("changelog dates", () => {
  const E = (date: string, title = date) => ({ date, title, body: "" }) as never;
  const all = [
    E("2026-12-24", "a"),
    E("2026-12-24", "b"),
    E("2026-12-20"),
    E("2026-11-30"),
    E("2026-12-01"),
  ];

  it("works out rolling windows, months and own dates", () => {
    expect(dateWindow("7d", undefined, undefined, "2026-12-24")).toEqual({
      start: "2026-12-18",
      end: "2026-12-24",
    });
    expect(dateWindow("30d", undefined, undefined, "2026-12-24")).toEqual({
      start: "2026-11-25",
      end: "2026-12-24",
    });
    expect(dateWindow("2026-02", undefined, undefined, "2026-12-24")).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
    expect(dateWindow("range", "2026-12-20", "2026-12-01", "x")).toEqual({
      start: "2026-12-01",
      end: "2026-12-20",
    });
    expect(dateWindow("range", "2026-12-20", undefined, "x")).toEqual({
      start: "2026-12-20",
      end: undefined,
    });
    expect(dateWindow("range", "nope", undefined, "x")).toBeUndefined();
    expect(dateWindow(undefined, "2026-12-20", undefined, "x")).toBeUndefined();
  });

  it("keeps only entries inside the dates", () => {
    const w = dateWindow("2026-12", undefined, undefined, "2026-12-24")!;
    expect(filterChanges(all, { start: w.start, end: w.end }).map((e) => e.date)).toEqual([
      "2026-12-24",
      "2026-12-24",
      "2026-12-20",
      "2026-12-01",
    ]);
  });

  it("puts the busiest days first, newer first on a tie, same-day order kept", () => {
    expect(filterChanges(all, { sort: "busiest" }).map((e) => e.title)).toEqual([
      "a",
      "b",
      "2026-12-20",
      "2026-12-01",
      "2026-11-30",
    ]);
  });

  it("lists months newest first with counts", () => {
    expect(monthsOf(all)).toEqual([
      { month: "2026-12", count: 4 },
      { month: "2026-11", count: 1 },
    ]);
  });

  it("reads and cleans the address bar", () => {
    expect(
      changelogSearch.parse({ sort: "busiest", when: "2026-12", from: "bad", to: "2026-12-01" }),
    ).toEqual({
      sort: "busiest",
      when: "2026-12",
      to: "2026-12-01",
    });
    expect(changelogSearch.parse({ when: "2026-13" })).toEqual({});
  });
});
