import { describe, expect, it } from "vitest";

import {
  authorsPage,
  builderMove,
  builderShareText,
  hitRate,
  joinedConfirmed,
  layoutGraph,
  momentumShare,
  momentumYardstick,
  risingRatio,
} from "@/lib/builders";
import { earlyParts } from "@/lib/early";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 14);

describe("rising builders", () => {
  it("needs the newest repo to gain at least twice as fast as the builder's history", () => {
    expect(risingRatio(10, 4, 3)).toBe(2.5);
    expect(risingRatio(7, 4, 3)).toBeNull();
  });
  it("needs two older repos and at least 3 stars a day", () => {
    expect(risingRatio(10, 1, 1)).toBeNull();
    expect(risingRatio(2, 0.2, 5)).toBeNull();
  });
});

describe("builder moves", () => {
  const base = {
    login: "octocat",
    followers: 5000,
    isOwner: false,
    commits: 4,
    firstCommitAt: now - 3 * DAY,
    reachesBack: true,
    repoCreatedAt: now - 400 * DAY,
    now,
  };
  it("flags a notable builder's first commits to an existing repo as joined", () => {
    expect(builderMove(base)).toBe("joined");
  });
  it("flags a notable builder on a repo under 30 days old as started", () => {
    expect(
      builderMove({
        ...base,
        isOwner: true,
        commits: 0,
        firstCommitAt: null,
        repoCreatedAt: now - 10 * DAY,
      }),
    ).toBe("started");
  });
  it("ignores builders under 1,000 followers, long-time contributors and short commit samples", () => {
    expect(builderMove({ ...base, followers: 999 })).toBeNull();
    expect(builderMove({ ...base, firstCommitAt: now - 60 * DAY })).toBeNull();
    expect(builderMove({ ...base, reachesBack: false })).toBeNull();
    expect(builderMove({ ...base, followers: null })).toBeNull();
  });
  it("never counts AI co-author tags, GitHub's web-commit account or bots as a move", () => {
    const fresh = { ...base, isOwner: true, commits: 3, repoCreatedAt: now - 5 * DAY };
    for (const login of ["claude", "Copilot", "web-flow", "renovate[bot]", "cursoragent"]) {
      expect(builderMove({ ...base, login })).toBeNull();
      expect(builderMove({ ...fresh, login })).toBeNull();
    }
    expect(builderMove({ ...fresh, login: "claudette" })).toBe("started");
  });
  it("feeds the Early Signal's notable-builders part", () => {
    const input = {
      stars: 100,
      forks: 10,
      s1: null,
      s7: null,
      f1: null,
      f7: null,
      days: 8,
      pushedAt: null,
      commits7d: null,
      now,
    };
    expect(earlyParts({ ...input, ext: { moves: 3 } }).parts.notable).toBe(1);
    expect(
      earlyParts({ ...input, ext: { notable: { count: 1, sampled: 10, names: [] }, moves: 1 } })
        .parts.notable,
    ).toBeCloseTo(2 / 3);
    expect(earlyParts({ ...input, ext: {} }).parts.notable).toBeNull();
  });
});

describe("builder hit rate", () => {
  it("counts a call as a hit when either window hit, and skips calls with no outcome yet", () => {
    const r = hitRate([
      { s: 1000, s7: 1100, s30: null },
      { s: 1000, s7: 1010, s30: 1300 },
      { s: 1000, s7: 1010, s30: 1100 },
      { s: 1000, s7: null, s30: null },
    ]);
    expect(r).toEqual({ calls: 4, resolved: 3, hits: 2, rate: 2 / 3 });
  });
  it("has no rate before any call resolves", () => {
    expect(hitRate([]).rate).toBeNull();
  });
});

describe("graph layout", () => {
  it("is repeatable, stays inside the frame and keeps linked nodes closer than unlinked ones", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const links: [string, string][] = [["a", "b"]];
    const one = layoutGraph(ids, links);
    expect([...layoutGraph(ids, links)]).toEqual([...one]);
    for (const p of one.values()) {
      expect(p.x).toBeGreaterThanOrEqual(40);
      expect(p.x).toBeLessThanOrEqual(960);
      expect(p.y).toBeGreaterThanOrEqual(28);
      expect(p.y).toBeLessThanOrEqual(612);
    }
    const dist = (x: string, y: string) =>
      Math.hypot(one.get(x)!.x - one.get(y)!.x, one.get(x)!.y - one.get(y)!.y);
    expect(dist("a", "b")).toBeLessThan(dist("c", "d"));
  });
});

describe("most followed", () => {
  it("ranks by Omnivarus follows once there are enough: newest follows first, then total, and skips builders nobody follows", async () => {
    const { followTrend } = await import("@/lib/builders");
    const t = followTrend([
      { login: "old-favourite", follows: 40, recent: 0 },
      { login: "rising", follows: 6, recent: 5 },
      { login: "nobody", follows: 0, recent: 0 },
      { login: "steady", follows: 12, recent: 5 },
    ]);
    expect(t.ranked.map((r) => r.login)).toEqual(["steady", "rising", "old-favourite"]);
    expect(t.total).toBe(58);
    expect(t.recent).toBe(10);
    expect(t.rankable).toBe(true);
  });
  it("with too few follows, lists by total then name and doesn't rank", async () => {
    const { followTrend, FOLLOW_RANK_MIN } = await import("@/lib/builders");
    const t = followTrend([
      { login: "zed", follows: 1, recent: 1 },
      { login: "amy", follows: 1, recent: 0 },
      { login: "two", follows: 2, recent: 0 },
    ]);
    expect(t.total).toBeLessThan(FOLLOW_RANK_MIN);
    expect(t.rankable).toBe(false);
    expect(t.ranked.map((r) => r.login)).toEqual(["two", "amy", "zed"]);
  });
});

describe("builder cards", () => {
  it("compares momentum with the top builder as a clamped percent", () => {
    expect(momentumShare(50, 200)).toBe(25);
    expect(momentumShare(200, 200)).toBe(100);
    expect(momentumShare(-5, 200)).toBe(0);
    expect(momentumShare(300, 200)).toBe(100);
  });
  it("puts the yardstick at the 90th percentile so one outlier can't flatten the bars", () => {
    const list = [4903, 354, 317, 275, 205, 190, 126, 118, 99, 80];
    expect(momentumYardstick(list)).toBe(354);
    expect(momentumShare(4903, momentumYardstick(list))).toBe(100);
    expect(momentumShare(190, momentumYardstick(list))).toBe(54);
    expect(momentumYardstick([])).toBe(0);
    expect(momentumYardstick([12])).toBe(12);
  });
  it("shows no bar when there is nothing to compare against", () => {
    expect(momentumShare(10, 0)).toBeNull();
    expect(momentumShare(Number.NaN, 10)).toBeNull();
  });
  it("writes share text with the right plural", () => {
    expect(builderShareText("octo", 1, "octo/a")).toBe(
      "octo on Omnivarus: 1 tracked repo, loudest is octo/a.",
    );
    expect(builderShareText("octo", 3, null)).toBe("octo on Omnivarus: 3 tracked repos.");
  });
});

describe("graphPositions", () => {
  it("places every builder and repo, the same way each time", async () => {
    const { graphPositions } = await import("@/lib/builders");
    const g = {
      builders: [{ login: "a" }, { login: "b" }],
      repos: [{ id: 1 }, { id: 2 }],
      links: [
        { login: "a", repo_id: 1 },
        { login: "b", repo_id: 1 },
        { login: "b", repo_id: 2 },
      ],
    };
    const pos = graphPositions(g);
    expect(Object.keys(pos).sort()).toEqual(["b:a", "b:b", "r:1", "r:2"]);
    expect(graphPositions(g)).toEqual(pos);
  });
});

describe("authorsPage", () => {
  const ranked = Array.from({ length: 60 }, (_, i) => ({ owner: `b${i + 1}`, momentum: 600 - i }));

  it("sends one page with ranks, the total and the top three", () => {
    const p = authorsPage(ranked, 2, false, 25);
    expect(p.total).toBe(60);
    expect(p.pages).toBe(3);
    expect(p.rows).toHaveLength(25);
    expect(p.rows[0]).toMatchObject({ owner: "b26", rank: 26 });
    expect(p.podium.map((a) => a.owner)).toEqual(["b1", "b2", "b3"]);
    expect(p.yardstick).toBe(momentumYardstick(ranked.map((a) => a.momentum)));
  });

  it("lowest first flips the order but keeps each rank", () => {
    const p = authorsPage(ranked, 1, true, 25);
    expect(p.rows[0]).toMatchObject({ owner: "b60", rank: 60 });
    expect(p.rows[24]).toMatchObject({ owner: "b36", rank: 36 });
    expect(p.podium[0]?.owner).toBe("b1");
  });

  it("clamps a page past the end and handles an empty list", () => {
    expect(authorsPage(ranked, 99, false, 25)).toMatchObject({ page: 3, offset: 50 });
    expect(authorsPage(ranked, 3, false, 25).rows).toHaveLength(10);
    expect(authorsPage([], 4, false, 25)).toMatchObject({ total: 0, page: 1, pages: 1, rows: [] });
  });
});

describe("joined history check", () => {
  it("keeps joined only when GitHub found no earlier commit by that builder", () => {
    expect(joinedConfirmed([])).toBe(true);
    expect(joinedConfirmed([{ sha: "abc" }])).toBe(false);
  });
  it("drops joined when the check failed or timed out", () => {
    expect(joinedConfirmed(null)).toBe(false);
  });
});
