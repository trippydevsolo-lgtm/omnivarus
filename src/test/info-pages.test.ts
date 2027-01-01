import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { NAV_GROUPS, isCurrent } from "@/components/site-nav";

const PAGES = ["/about", "/developers", "/support", "/pricing", "/partners"];
const all = NAV_GROUPS.flatMap((g) => g.pages);

describe("About, Public API, Support, Pricing and Partners pages", () => {
  it("are in the menus and the sitemap", () => {
    const sitemap = readFileSync("src/lib/sitemap.ts", "utf8");
    for (const p of PAGES) {
      expect(
        all.some((n) => n.to === p),
        p,
      ).toBe(true);
      expect(sitemap).toContain(`"${p}"`);
    }
  });
  it("link the pages that were only reachable from tabs", () => {
    for (const p of ["/calls/evidence", "/changelog/method", "/roadmap/ideas"]) {
      expect(
        all.some((n) => n.to === p),
        p,
      ).toBe(true);
    }
    const tabs = all.filter((n) => n.to === "/authors").map((n) => n.search?.tab ?? "");
    expect(tabs).toEqual(expect.arrayContaining(["", "followers", "rising", "moves"]));
  });
  it("marks only the open Builders tab as current", () => {
    const builders = all.find((n) => n.to === "/authors" && !n.search)!;
    const rising = all.find((n) => n.search?.tab === "rising")!;
    expect(isCurrent(builders, "/authors", "rising")).toBe(false);
    expect(isCurrent(rising, "/authors", "rising")).toBe(true);
    expect(isCurrent(builders, "/authors", undefined)).toBe(true);
  });
  it("never shows a price, a tip jar or a wallet", () => {
    const src = PAGES.map((p) => readFileSync(`src/routes${p}.tsx`, "utf8")).join("\n");
    expect(src).not.toMatch(/\$\d+[.,]?\d*\s*\/\s*(mo|month|year)|tip jar|wallet|0x[0-9a-f]{20,}/i);
  });
});
