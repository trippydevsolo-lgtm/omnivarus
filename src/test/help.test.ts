import { describe, expect, it } from "vitest";

import { FAQ, matchesPage, pageSuggestions, searchHelp, tokens } from "@/lib/help";

const ANCHORS = [
  "share-images",
  "discord-alerts",
  "page-layout",
  "live-updates",
  "open-source",
  "legal",
  "name",
  "data-source",
  "labels",
  "early-signal",
  "post-quantum",
  "malware-guard",
  "adult-content",
  "not-featured",
  "warming",
  "roadmap",
  "status",
  "faq",
  "called-it",
  "compare-tray",
  "builders",
  "qday",
  "watchlist-export",
  "watchlist-changes",
  "evidence-levels",
  "december-2026",
  "supply-chain",
  "agent-security",
  "identity-passkeys",
  "build-integrity",
  "secrets-hygiene",
  "translate",
  "community",
  "moved-repos",
  "licenses",
  "calls-proof",
  "maintenance",
  "rate-limit",
  "your-data",
  "badges",
  "api",
  "backups",
];

describe("quick answers", () => {
  it("every answer links a known Method anchor", () => {
    for (const e of FAQ) expect(ANCHORS).toContain(e.anchor);
  });

  it("finds answers from newcomer wording", () => {
    expect(searchHelp("is this repo a virus")[0]?.title).toMatch(/malware|flag/i);
    expect(searchHelp("why can't I see porn repos")[0]?.title).toMatch(/adult/i);
    expect(searchHelp("move my bookmarks to my phone")[0]?.title).toMatch(/watchlist/i);
    expect(searchHelp("what does ≈ mean")[0]?.title).toMatch(/≈|estimate/i);
    expect(searchHelp("is the hit rate cherry picked")[0]?.title).toMatch(/Called it/);
  });

  it("puts the Breakout rule first when asked why a repo is not Breakout", () => {
    expect(searchHelp("why is my repo not breakout")[0]?.title).toBe(
      "Why is nothing labelled Breakout?",
    );
    expect(searchHelp("my repo was renamed")[0]?.title).toMatch(/moved or renamed/);
  });

  it("includes glossary terms", () => {
    expect(
      searchHelp("confidence").some((r) => r.kind === "term" && r.title === "Confidence"),
    ).toBe(true);
  });

  it("returns nothing for empty or stop-word questions", () => {
    expect(searchHelp("")).toEqual([]);
    expect(searchHelp("what is the")).toEqual([]);
    expect(searchHelp("zzqx")).toEqual([]);
    expect(tokens("Why is it?")).toEqual([]);
  });

  it("suggests answers for the current page", () => {
    expect(pageSuggestions("/watchlist").every((r) => /watchlist/i.test(r.title + r.body))).toBe(
      true,
    );
    expect(pageSuggestions("/repo/a/b").length).toBeGreaterThan(0);
    expect(pageSuggestions("/terms")).toHaveLength(4);
  });

  it("matches route prefixes exactly", () => {
    expect(matchesPage("/", "/")).toBe(true);
    expect(matchesPage("/screener", "/")).toBe(false);
    expect(matchesPage("/qday/leaderboard", "/qday")).toBe(true);
    expect(matchesPage("/qdayx", "/qday")).toBe(false);
  });
});

describe("not featured", () => {
  it("answers why a repo is missing from the Call board", () => {
    expect(searchHelp("why is a repo missing from the call board")[0]?.anchor).toBe("not-featured");
  });
});
