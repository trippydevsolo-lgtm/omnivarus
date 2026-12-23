import { describe, expect, it } from "vitest";

import {
  ALL_ITEMS,
  PHASES,
  autoApprove,
  checkRequest,
  matchableRequests,
  matchRoadmap,
  similarity,
} from "@/lib/roadmap";

const kind = (
  title: string,
  body = "",
  existing: { id: string; title: string }[] = [],
  history = { recentTitles: [] as string[], sentToday: 0 },
) => checkRequest(title, body, existing, history);

describe("roadmap request check", () => {
  it("has unique item ids that fit the vote target format", () => {
    const ids = ALL_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,80}$/);
  });

  it("answers Already planned for something on the main roadmap", () => {
    const v = kind("Please add a free public API");
    expect(v).toMatchObject({ kind: "planned", itemId: "public-api", where: "main" });
  });

  it("answers Already planned for something on the future roadmap", () => {
    expect(kind("Send findings to Jira")).toMatchObject({
      kind: "planned",
      itemId: "tickets",
      where: "future",
    });
    expect(matchRoadmap("Slack alerts when a repo breaks out")?.id).toBe("chat-alerts");
  });

  it("merges a duplicate of an existing community request", () => {
    const existing = [{ id: "r1", title: "Dark and light theme switch" }];
    expect(kind("Light and dark theme switch", "", existing)).toMatchObject({
      kind: "duplicate",
      requestId: "r1",
    });
    expect(kind("Keyboard shortcuts for the screener", "", existing).kind).toBe("ok");
  });

  it("blocks paid rankings or call placement", () => {
    expect(kind("Let projects pay for a higher ranking")).toMatchObject({
      kind: "blocked",
      rule: "paid-placement",
    });
    expect(kind("Sponsored Called it placement for startups")).toMatchObject({
      kind: "blocked",
      rule: "paid-placement",
    });
  });

  it("blocks removing or hiding malware flags", () => {
    expect(kind("Let owners remove the malware flag")).toMatchObject({
      kind: "blocked",
      rule: "malware-flags",
    });
    expect(kind("Option to hide warnings on my repo")).toMatchObject({
      kind: "blocked",
      rule: "malware-flags",
    });
  });

  it("blocks exposing security details or secrets", () => {
    expect(kind("Show the leaked API keys found in each repo")).toMatchObject({
      kind: "blocked",
      rule: "security-details",
    });
    expect(kind("Publish exploit details for every finding")).toMatchObject({
      kind: "blocked",
      rule: "security-details",
    });
  });

  it("blocks anything targeting a country or group", () => {
    expect(kind("Flag every repo from Russian developers")).toMatchObject({
      kind: "blocked",
      rule: "targeting",
    });
    expect(kind("Filter builders by nationality")).toMatchObject({
      kind: "blocked",
      rule: "targeting",
    });
  });

  it("blocks empty, too-short and links-only suggestions", () => {
    expect(kind("")).toMatchObject({ kind: "blocked", rule: "too-short" });
    expect(kind("cool")).toMatchObject({ kind: "blocked", rule: "too-short" });
    expect(kind("https://example.com/buy-now")).toMatchObject({
      kind: "blocked",
      rule: "links-only",
    });
    expect(
      kind("Check this out", "https://a.com https://b.com https://c.com great stuff here"),
    ).toMatchObject({ kind: "blocked", rule: "spam" });
  });

  it("blocks a repeated post and the fourth suggestion of the day", () => {
    expect(
      kind("Keyboard shortcuts for the screener", "", [], {
        recentTitles: ["keyboard shortcuts for the screener!"],
        sentToday: 1,
      }),
    ).toMatchObject({ kind: "blocked", rule: "repeated" });
    expect(
      kind("Keyboard shortcuts for the screener", "", [], { recentTitles: [], sentToday: 3 }),
    ).toMatchObject({ kind: "blocked", rule: "daily-limit" });
    expect(
      kind("Keyboard shortcuts for the screener", "", [], { recentTitles: [], sentToday: 2 }).kind,
    ).toBe("ok");
  });

  it("auto-approves only accounts 7+ days old with no rejected posts", () => {
    expect(autoApprove(7, 0).approve).toBe(true);
    expect(autoApprove(6.9, 0).approve).toBe(false);
    expect(autoApprove(30, 1).approve).toBe(false);
  });

  it("scores word overlap between 0 and 1", () => {
    expect(similarity("dark theme", "dark theme")).toBe(1);
    expect(similarity("dark theme", "keyboard shortcuts")).toBe(0);
  });
});

describe("roadmap shipped items", () => {
  it("matches suggestions for things already live to their shipped item", () => {
    expect(matchRoadmap("Hide adult content by default")?.id).toBe("adult-filter");
    expect(matchRoadmap("Export watchlist to a file")?.id).toBe("watchlist-tools");
    expect(PHASES[0]?.items.find((i) => i.id === "malware-guard")?.status).toBe("shipped");
  });
});

describe("which requests a suggestion is matched against", () => {
  it("leaves out other members' requests that are still waiting for review", () => {
    const rows = [
      { id: "1", title: "Dark mode", status: "pending", user_id: "other" },
      { id: "2", title: "CSV export", status: "approved", user_id: "other" },
      { id: "3", title: "Mine", status: "pending", user_id: "me" },
    ];
    expect(matchableRequests(rows, "me").map((r) => r.id)).toEqual(["2", "3"]);
  });
});
