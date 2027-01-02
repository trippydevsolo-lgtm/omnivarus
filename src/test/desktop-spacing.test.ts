import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Desktop spacing pass (2 Jan 2027): pages use the full width instead of leaving a third empty.
const read = (p: string) => readFileSync(p, "utf8");
const builders = read("src/routes/authors.tsx");
const call = read("src/routes/calls_.$n.tsx");
const profile = read("src/routes/author.$login.tsx");
const chrome = read("src/components/site-chrome.tsx");
const css = read("src/styles.css");

describe("Desktop spacing", () => {
  it("Rising and Builder moves are no longer capped at a narrow column", () => {
    expect(builders).not.toContain("max-w-5xl");
    expect(builders).toContain("md:grid-cols-2 xl:grid-cols-3");
  });
  it("the moves pager sits inside the sort card", () => {
    const bar = builders.indexOf('labels={["Newest first", "Oldest first"]}');
    const pager = builders.indexOf('label={tr("Builder moves pages, top")}');
    const list = builders.indexOf('data-testid="moves-cards"');
    expect(bar).toBeGreaterThan(-1);
    expect(pager).toBeGreaterThan(bar);
    expect(pager).toBeLessThan(list);
  });
  it("a Call page puts why it was called beside the receipt", () => {
    expect(call).toContain("lg:grid-cols-2");
    expect(call).toContain('className="mt-10 lg:mt-0"');
    expect(call).not.toContain("lg:sticky");
  });
  it("builder profiles only use the side rail with enough repos", () => {
    expect(profile).toContain("const railed = author.repos.length >= 10");
    expect(profile).toContain("xl:grid-cols-3");
  });
  it("the header tucks away on scroll down and frees the sticky tab offset", () => {
    expect(chrome).toContain("useTuckOnScroll(ref)");
    expect(chrome).toContain('"--header-h", "0px"');
    expect(css).toContain('.nav-float[data-tucked="true"]');
    expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.nav-float,/);
  });
});

describe("Landing Called it peek", () => {
  it("open Calls and latest results use the same repo pop-up as the Top 5", () => {
    const called = read("src/components/landing-called.tsx");
    expect(called).toContain("<RepoHover repo={repo}>");
    expect(called).toContain("namesQuery(shown)");
    expect(called.match(/<RepoName /g)?.length).toBe(2);
  });
});
