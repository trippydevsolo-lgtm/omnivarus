import { describe, expect, it } from "vitest";

import { groupOf, isCurrent, NAV_GROUPS } from "@/components/site-nav";

const page = (to: string) =>
  NAV_GROUPS.flatMap((g) => g.pages).find((p) => p.to === to && !p.search)!;

describe("main menu groups", () => {
  it("lists every page once, in six groups", () => {
    expect(NAV_GROUPS.map((g) => g.id)).toEqual([
      "discover",
      "calls",
      "builders",
      "safety",
      "community",
      "about",
    ]);
    const keys = NAV_GROUPS.flatMap((g) => g.pages.map((p) => `${p.to}?${p.search?.tab ?? ""}`));
    expect(new Set(keys).size).toBe(keys.length);
    for (const to of [
      "/movers",
      "/graph",
      "/qday",
      "/status",
      "/changelog",
      "/badge",
      "/calls/finds",
    ])
      expect(keys.some((k) => k.startsWith(`${to}?`))).toBe(true);
  });
  it("marks the open page and its group", () => {
    expect(groupOf("/movers", undefined)).toBe("discover");
    expect(groupOf("/calls/board", undefined)).toBe("calls");
    expect(isCurrent(page("/calls"), "/calls/board", undefined)).toBe(false);
    expect(groupOf("/qday/leaderboard", undefined)).toBe("safety");
    expect(groupOf("/docs/signals", undefined)).toBe("about");
    expect(groupOf("/repo/a/b", undefined)).toBeUndefined();
    expect(isCurrent(page("/"), "/screener", undefined)).toBe(false);
  });
  it("tells Followers apart from Builders", () => {
    const followers = NAV_GROUPS[2]!.pages[1]!;
    expect(isCurrent(followers, "/authors", "followers")).toBe(true);
    expect(isCurrent(page("/authors"), "/authors", "followers")).toBe(false);
    expect(isCurrent(page("/authors"), "/authors", undefined)).toBe(true);
  });
});
