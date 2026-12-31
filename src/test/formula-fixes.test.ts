import { describe, expect, it } from "vitest";
import { bestRepoMomentum, rankAuthors } from "@/lib/builders";
import { callOutcome, hitRecord, HIT_7D, repoGone } from "@/lib/early";
import { outcomeLine } from "@/lib/calls-ledger";
import { eventText } from "@/lib/discord-alerts";

describe("Builders ranking: best repo above zero", () => {
  it("takes the single best positive value", () => {
    expect(bestRepoMomentum([10, 50, -30, null, 5, 20, 1])).toBe(50);
    expect(bestRepoMomentum([-5, null, 0])).toBe(0);
    expect(bestRepoMomentum([])).toBe(0);
  });
  it("many small repos no longer beat one strong repo", () => {
    const row = (owner: string, name: string, momentum: number) => ({
      owner,
      name,
      avatar_url: null,
      sector: "DevTools",
      stars: 100,
      momentum,
    });
    const ranked = rankAuthors([
      ...Array.from({ length: 8 }, (_, i) => row("many", `r${i}`, 10)),
      row("one", "big", 60),
      row("neg", "a", 40),
      row("neg", "b", -200),
      row("pair", "a", 35),
      row("pair", "b", 35),
    ]);
    // Two strong repos no longer beat one stronger one: each builder counts their best repo only.
    expect(ranked.map((a) => [a.owner, a.momentum])).toEqual([
      ["one", 60],
      ["neg", 40],
      ["pair", 35],
      ["many", 10],
    ]);
  });
});

describe("Calls on a repo that's gone", () => {
  it("graded with no reading is a miss, not pending", () => {
    expect(callOutcome(100, null, HIT_7D)).toBe("pending");
    expect(callOutcome(100, null, HIT_7D, "2026-12-30T00:00:00Z")).toBe("miss");
    expect(repoGone(null, "2026-12-30T00:00:00Z")).toBe(true);
    expect(repoGone(120, "2026-12-30T00:00:00Z")).toBe(false);
  });
  it("counts against the hit rate", () => {
    const r = hitRecord([
      {
        stars_at_call: 100,
        stars_7d: 120,
        stars_30d: null,
        checked_7d_at: "x",
        checked_30d_at: null,
      },
      {
        stars_at_call: 100,
        stars_7d: null,
        stars_30d: null,
        checked_7d_at: "x",
        checked_30d_at: null,
      },
    ]);
    expect([r.checked7, r.hits7]).toEqual([2, 1]);
  });
  const call = {
    id: 9,
    repo_id: 1,
    full_name: "a/b",
    called_at: "2026-12-23T00:00:00Z",
    score: 72,
    confidence: 75,
    stars_at_call: 100,
    forks_at_call: 1,
    reasons: null,
    stars_7d: null,
    checked_7d_at: "2026-12-30T00:00:00Z",
    stars_30d: null,
    checked_30d_at: null,
  };
  it("is fingerprinted as gone in the ledger", () => {
    expect(outcomeLine(call as never, 7)).toMatch(/\|9\|7d\|gone\|/);
    expect(outcomeLine(call as never, 30)).toBeNull();
  });
  it("posts a miss to Discord without a made-up number", () => {
    const text = eventText({ kind: "grade7", call } as never);
    expect(text).toContain("Miss at 7 days");
    expect(text).toContain("no longer serves");
    expect(text).not.toMatch(/NaN|null/);
  });
});
