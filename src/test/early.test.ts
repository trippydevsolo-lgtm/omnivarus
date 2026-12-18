import { describe, expect, it } from "vitest";

import {
  callOutcome,
  computeEarly,
  earlyConfidence,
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
});
