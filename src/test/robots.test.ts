import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Google's robots rules: longest matching path wins, Allow wins ties; `$` ends a path, `*` is any run.
const rules = readFileSync("public/robots.txt", "utf8")
  .split("\n")
  .map((l) => l.trim())
  .filter((l) => /^(allow|disallow):/i.test(l))
  .map((l) => {
    const [k, ...v] = l.split(":");
    return { allow: k!.toLowerCase() === "allow", path: v.join(":").trim() };
  });
const toRe = (p: string) =>
  new RegExp(
    "^" +
      p
        .replace(/[.+?^{}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\\\$$|\$$/, "$"),
  );
const allowed = (url: string) => {
  const hits = rules.filter((r) => toRe(r.path).test(url));
  if (hits.length === 0) return true;
  hits.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return hits[0]!.allow;
};

describe("robots.txt", () => {
  it("keeps builder pages crawlable", () => {
    expect(allowed("/authors")).toBe(true);
    expect(allowed("/authors?tab=followers")).toBe(true);
    expect(allowed("/author/torvalds")).toBe(true);
  });
  it("hides sign-in, profile, admin and the API", () => {
    expect(allowed("/auth")).toBe(false);
    expect(allowed("/auth?redirect=/profile")).toBe(false);
    expect(allowed("/profile")).toBe(false);
    expect(allowed("/admin/site")).toBe(false);
    expect(allowed("/api/public/v1/calls")).toBe(false);
  });
  it("lets link previews fetch share pictures and badges", () => {
    expect(allowed("/api/public/og/call/1")).toBe(true);
    expect(allowed("/api/public/badge/a/b")).toBe(true);
  });
  it("points crawlers at the sitemap index", () => {
    expect(readFileSync("public/robots.txt", "utf8")).toMatch(
      /^Sitemap: https:\/\/omnivarus\.dev\/sitemap\.xml$/m,
    );
    expect(allowed("/sitemap.xml")).toBe(true);
    expect(allowed("/sitemaps/pages.xml")).toBe(true);
    expect(allowed("/sitemaps/repos/1.xml")).toBe(true);
  });
});
