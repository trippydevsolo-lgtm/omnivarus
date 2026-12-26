import { describe, expect, it } from "vitest";

import {
  badgeSvg,
  badgeValue,
  cardStats,
  isMetric,
  parseTheme,
  repoCardEmbedSvg,
  sparkPoints,
  widgetHtml,
  type EmbedRepo,
} from "@/lib/embed";
import { apiRepo, parseListParams, type ApiRow } from "@/lib/public-api";

const repo = (over: Partial<EmbedRepo> = {}): EmbedRepo => ({
  full_name: "acme/rocket",
  description: "Fast <script>alert(1)</script> & safe",
  language: "Rust",
  stars: 6100,
  momentum: 42.36,
  v1h: 1,
  v24h: 5,
  v7d: 30,
  v1h_measured: true,
  v24h_measured: true,
  v7d_measured: true,
  flagged: false,
  spark: [1, 2, 3, 5],
  pq: undefined,
  ...over,
});

describe("badges", () => {
  it("shows momentum only with growth evidence", () => {
    expect(badgeValue(repo(), "momentum").text).toBe("momentum 42.4");
    const cold = repo({ stars: 0, v1h_measured: false, v24h_measured: false, v7d_measured: false });
    expect(badgeValue(cold, "momentum").text).toBe("warming up");
    expect(badgeValue(cold, "signal").text).toBe("warming up");
  });
  it("never shows an estimated 7-day growth", () => {
    expect(badgeValue(repo({ v7d_measured: false }), "growth").text).toBe("warming up");
  });
  it("separates never scanned from no public-key crypto", () => {
    expect(badgeValue(repo(), "qday").text).toBe("not scanned");
    expect(badgeValue(repo({ pq: null }), "qday").text).toBe("no public-key crypto");
  });
  it("hides flagged and untracked repos", () => {
    expect(badgeValue(repo({ flagged: true }), "momentum").text).toBe("hidden");
    expect(badgeValue(null, "signal").text).toBe("not tracked");
    expect(cardStats(repo({ flagged: true }))).toEqual([]);
  });
  it("accepts only known metrics and themes", () => {
    expect(isMetric("qday")).toBe(true);
    expect(isMetric("stars")).toBe(false);
    expect(isMetric(null)).toBe(false);
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("<x>")).toBe("dark");
  });
  it("escapes text in every output", () => {
    const svg = badgeSvg({ text: "a<b>&c", tone: "good" }, false);
    expect(svg).not.toContain("<b>");
    const card = repoCardEmbedSvg("acme/rocket", repo(), "dark");
    expect(card).not.toContain("<script>");
    expect(card).toContain("&#60;script&#62;");
    const html = widgetHtml("acme/rocket", repo(), "light", "https://omnivarus.dev");
    expect(html).not.toContain("<script>");
    expect(html).toContain('href="https://omnivarus.dev/repo/acme/rocket"');
  });
  it("leaves a hidden repo's description out of card and widget", () => {
    const hidden = repo({ flagged: true });
    expect(repoCardEmbedSvg("acme/rocket", hidden, "dark")).not.toContain("Fast");
    expect(widgetHtml("acme/rocket", hidden, "dark", "https://omnivarus.dev")).not.toContain(
      "Fast",
    );
  });
  it("draws no line from fewer than two points", () => {
    expect(sparkPoints([5], 100, 20)).toBe("");
    expect(sparkPoints([1, 2], 100, 20).split(" ")).toHaveLength(2);
  });
});

const row = (over: Partial<ApiRow> = {}): ApiRow => ({
  full_name: "acme/rocket",
  owner: "acme",
  name: "rocket",
  description: null,
  language: null,
  topics: null,
  license: null,
  sector: null,
  stars: 10,
  forks: 1,
  fetched_at: null,
  v1h: 0,
  v24h: 12.345,
  v7d: 100,
  v1h_measured: false,
  v24h_measured: true,
  v7d_measured: false,
  momentum: 12.34,
  early_score: 80,
  early_prev: 70,
  early_days: 3,
  early_conf: 0.5,
  ...over,
});

describe("public API", () => {
  it("marks estimates and hides Early Signal while warming up", () => {
    const r = apiRepo(row(), "https://omnivarus.dev");
    expect(r.growth["7d"]).toEqual({ percent: 100, measured: false });
    expect(r.growth["24h"].percent).toBe(12.35);
    expect(r.early_signal).toEqual({ state: "warming_up", day: 3 });
    expect(r.qday).toBeNull();
    expect(r.url).toBe("https://omnivarus.dev/repo/acme/rocket");
  });
  it("gives no momentum number without growth evidence", () => {
    const r = apiRepo(
      row({ stars: 0, v24h_measured: false, v7d_measured: false }),
      "https://omnivarus.dev",
    );
    expect(r.momentum).toBeNull();
  });
  it("shows Early Signal after 7 days", () => {
    const r = apiRepo(row({ early_days: 8, early_conf: 75 }), "https://omnivarus.dev");
    expect(r.early_signal).toMatchObject({ state: "ready", score: 80, direction: "rising" });
  });
  it("says insufficient_evidence when under half the formula has readings", () => {
    // 8 days watched: 0.5 * 8/14 = 0.29, plus half of 30% coverage = 0.44.
    const r = apiRepo(row({ early_days: 8, early_conf: 44 }), "https://omnivarus.dev");
    expect(r.early_signal).toMatchObject({ state: "insufficient_evidence" });
  });
  it("clamps list parameters", () => {
    expect(parseListParams(new URLSearchParams("limit=500&sort=bad"))).toEqual({
      limit: 100,
      sort: "momentum",
      sector: null,
    });
    expect(parseListParams(new URLSearchParams("limit=0&sort=early&sector=AI")).limit).toBe(1);
    expect(parseListParams(new URLSearchParams("")).limit).toBe(25);
  });
});

describe("shared signature", () => {
  it("adds the Call stamp to cards and widgets, never on hidden repos", async () => {
    const { signature, repoCardEmbedSvg, widgetHtml } = await import("@/lib/embed");
    const called = repo({ call: { n: 1, at: "21 Dec 2026" } });
    expect(signature(called)).toBe("// OMNIVARUS · CALLED #1 · 21 DEC 2026");
    expect(signature(repo())).toBe("// OMNIVARUS");
    expect(signature(repo({ flagged: true, call: { n: 1, at: "21 Dec 2026" } }))).toBe(
      "// OMNIVARUS",
    );
    expect(repoCardEmbedSvg("a/b", called, "dark")).toContain("CALLED #1");
    expect(widgetHtml("a/b", called, "dark", "https://omnivarus.dev")).toContain("CALLED #1");
  });
});

describe("tool audit fixes", () => {
  it("colours a falling repo's momentum badge amber", () => {
    expect(badgeValue(repo({ momentum: -0.1, v7d: -1 }), "momentum")).toEqual({
      text: "momentum -0.1",
      tone: "warn",
    });
    expect(badgeValue(repo(), "momentum").tone).toBe("good");
  });
  it("matches API sectors whatever their case and reports unknown ones", () => {
    expect(parseListParams(new URLSearchParams("sector=rust")).sector).toBe("Rust");
    expect(parseListParams(new URLSearchParams("sector=coding%20agents")).sector).toBe(
      "Coding Agents",
    );
    const bad = parseListParams(new URLSearchParams("sector=Nope"));
    expect(bad.sector).toBeNull();
    expect(bad.unknownSector).toBe("Nope");
    expect(parseListParams(new URLSearchParams("")).unknownSector).toBeUndefined();
  });
});
