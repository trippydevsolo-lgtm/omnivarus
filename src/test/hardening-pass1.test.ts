import { describe, expect, it } from "vitest";

import { clampPage } from "@/lib/pager";
import { embedHeaders } from "@/lib/embed.server";

describe("Screener page past the end", () => {
  const pages = (total: number, size: number) => Math.ceil(total / size);
  it("keeps a page that exists", () => expect(clampPage(3, pages(120, 25))).toBe(3));
  it("sends a page past the end to the last page", () =>
    expect(clampPage(99999, pages(120, 25))).toBe(5));
  it("sends zero and negative pages to page 1", () => {
    expect(clampPage(0, pages(120, 25))).toBe(1);
    expect(clampPage(-4, pages(120, 25))).toBe(1);
  });
  it("treats an empty list as one page", () => expect(clampPage(400, pages(0, 25))).toBe(1));
});

describe("embedHeaders", () => {
  it("locks SVG badges and cards so they can never run a script", () => {
    const h = embedHeaders("image/svg+xml; charset=utf-8");
    expect(h["content-security-policy"]).toContain("default-src 'none'");
    expect(h["content-security-policy"]).toContain("sandbox");
    expect(h["content-security-policy"]).not.toContain("script-src");
  });
  it("leaves the HTML widget's own policy to its route", () => {
    expect(embedHeaders("text/html; charset=utf-8")["content-security-policy"]).toBeUndefined();
  });
});
