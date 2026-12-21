import { describe, expect, it } from "vitest";

import {
  callOutcome,
  computeEarly,
  earlyConfidence,
  earlyParts,
  earlyScore,
  earlyView,
  readmeExcerpt,
  whyRising,
  type EarlyInput,
} from "@/lib/early";

const NOW = Date.parse("2026-12-21T12:00:00Z");
const base: EarlyInput = {
  stars: 1000,
  forks: 100,
  s1: null,
  s7: null,
  f1: null,
  f7: null,
  days: 0,
  pushedAt: null,
  commits7d: null,
  ext: null,
  now: NOW,
};

describe("early signal", () => {
  it("scores only over the parts that have evidence", () => {
    expect(
      earlyScore({
        accel: 1,
        forks: null,
        contributors: null,
        heartbeat: 0,
        notable: null,
        hn: null,
      }),
    ).toEqual({ score: 67, coverage: 0.45 });
    expect(
      earlyScore({
        accel: null,
        forks: null,
        contributors: null,
        heartbeat: null,
        notable: null,
        hn: null,
      }),
    ).toEqual({ score: 0, coverage: 0 });
  });

  it("gives a full score when every signal is at its ceiling", () => {
    const r = computeEarly({
      ...base,
      stars: 1500,
      s1: 1100,
      s7: 1000,
      forks: 160,
      f7: 100,
      days: 14,
      commits7d: 20,
      ext: {
        new_contributors: 4,
        notable: { count: 3, sampled: 30, names: ["a"] },
        hn: {
          stories: 1,
          points: 150,
          comments: 10,
          latest_at: "2026-12-20T00:00:00Z",
          top_id: "1",
          top_title: "Show HN",
        },
      },
    });
    expect(r.score).toBe(100);
    expect(r.conf).toBe(100);
  });

  it("ignores tiny star gains and counts old Hacker News stories for less", () => {
    const r = computeEarly({
      ...base,
      stars: 1003,
      s1: 1000,
      s7: 990,
      days: 8,
      ext: {
        hn: {
          stories: 1,
          points: 150,
          comments: 0,
          latest_at: "2026-10-01T00:00:00Z",
          top_id: "1",
          top_title: null,
        },
      },
    });
    expect(r.parts.accel).toBeCloseTo(0.4 * (13 / 990 / 0.5), 5);
    expect(r.parts.hn).toBeCloseTo(0.3, 5);
  });

  it("confidence is half watch time (full at 14 days), half evidence coverage", () => {
    expect(earlyConfidence(7, 0.6)).toBe(55);
    expect(earlyConfidence(7, 1)).toBe(75);
    expect(earlyConfidence(30, 1)).toBe(100);
  });

  it("stays warming up until 7 days of readings", () => {
    expect(earlyView({ early_score: 90, early_prev: 50, early_days: 6.9, early_conf: 80 })).toEqual(
      { state: "warming", day: 6 },
    );
    expect(
      earlyView({ early_score: null, early_prev: null, early_days: 20, early_conf: null }),
    ).toEqual({ state: "warming", day: 6 });
    expect(earlyView({ early_score: 72, early_prev: 60, early_days: 7, early_conf: 80 })).toEqual({
      state: "ready",
      score: 72,
      confidence: 80,
      direction: "rising",
      band: "Strong",
    });
    expect(
      earlyView({ early_score: 45, early_prev: 52, early_days: 9, early_conf: 60 }),
    ).toMatchObject({ direction: "falling", band: "Building" });
    expect(
      earlyView({ early_score: 20, early_prev: null, early_days: 9, early_conf: 60 }),
    ).toMatchObject({ direction: "new", band: "Quiet" });
  });

  it("judges calls: +10% in 7 days or +25% in 30 days is a hit", () => {
    expect(callOutcome(1000, null, 0.1)).toBe("pending");
    expect(callOutcome(1000, 1100, 0.1)).toBe("hit");
    expect(callOutcome(1000, 1099, 0.1)).toBe("miss");
    expect(callOutcome(1000, 1250, 0.25)).toBe("hit");
    expect(callOutcome(1000, 900, 0.25)).toBe("miss");
  });

  it("explains only what has evidence, strongest first", () => {
    const r = computeEarly({
      ...base,
      stars: 1500,
      s1: 1100,
      s7: 1000,
      days: 8,
      pushedAt: "2026-12-21T00:00:00Z",
    });
    const why = whyRising(r.facts, r.parts);
    expect(why.map((w) => w.title)).toEqual(["Stars are speeding up", "The code is moving"]);
    expect(why[0]?.text).toContain("400 new stars in the last 24 hours");
    expect(whyRising(null, null)).toEqual([]);
  });

  it("takes the first real paragraph of a README", () => {
    const md =
      '# Title\n\n[![badge](x.svg)](y)\n\n<p align="center"><img src="a.png"></p>\n\nA fast, **friendly** tool that turns [stored readings](z) into early signals for busy people.\n\n## Install';
    expect(readmeExcerpt(md)).toBe(
      "A fast, friendly tool that turns stored readings into early signals for busy people.",
    );
    expect(readmeExcerpt("# Only a title")).toBeNull();
  });

  it("scores young repos against other young repos, never above the usual rule", () => {
    const young: EarlyInput = {
      ...base,
      stars: 200,
      forks: 30,
      s1: 150,
      s7: null,
      f1: 20,
      f7: null,
      days: 3,
    };
    const usual = earlyParts(young).parts;
    expect(usual.accel).toBe(1);
    expect(usual.forks).toBe(1);
    const band = (mid: number, top: number) => ({ mid, top });
    // A third more stars and half more forks in a day is only the young median here: no credit.
    const atMedian = earlyParts({
      ...young,
      young: { growth7: null, growth1: band(1 / 3, 1), forks7: null, forks1: band(0.5, 1) },
    }).parts;
    expect(atMedian.accel).toBe(0);
    expect(atMedian.forks).toBe(0);
    // Halfway from the median to the top-10% line earns half credit.
    const half = earlyParts({
      ...young,
      young: { growth7: null, growth1: band(0, 2 / 3), forks7: null, forks1: band(0, 1) },
    }).parts;
    expect(half.accel).toBeCloseTo(0.5);
    expect(half.forks).toBeCloseTo(0.5);
    // Beating a quiet young crowd never earns more than the usual rule.
    const quiet = earlyParts({
      ...young,
      s1: 195,
      f1: 29,
      young: { growth7: null, growth1: band(0, 0.001), forks7: null, forks1: band(0, 0.001) },
    }).parts;
    expect(quiet.accel).toBeCloseTo(
      usual.accel === null ? 0 : earlyParts({ ...young, s1: 195 }).parts.accel!,
    );
    // No band yet: the usual rule applies.
    expect(
      earlyParts({ ...young, young: { growth7: null, growth1: null, forks7: null, forks1: null } })
        .parts.accel,
    ).toBe(1);
  });
});
