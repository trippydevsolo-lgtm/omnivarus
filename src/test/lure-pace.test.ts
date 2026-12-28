import { describe, expect, it } from "vitest";

import { LURE_AVG_GAIN, guardFlags, isHidden, lureFlag, starPace } from "@/lib/guard";
import {
  LURE_PRECHECK_AGAIN_MS,
  LURE_PRECHECK_LIMIT,
  hasLureFacts,
  lurePrecheckPick,
  type PrecheckRepo,
} from "@/lib/lure-precheck";

// Regression (Dec 2026): one network's repos, owners made 21 Dec, repos 22 Dec, 446-472 stars each, homepage on the
// owner's own github.io. 93 read on their burst day were hidden; 90 read later (+32 a day at most) stayed listed.
const late = {
  description: "Waves SSL G-Equalizer",
  topics: [],
  fullName: "b3lyaev60/waves-ssl-g-eq",
  homepage: "https://b3lyaev60.github.io/waves-ssl-g-eq/",
  gain24h: 12,
  stars: 463,
  ownerAgeDays: 7,
  repoAgeDays: 6,
  commits90d: 9,
};
const ids = (input: Parameters<typeof guardFlags>[0]) => guardFlags(input).map((f) => f.id);

describe("fresh-account lure: average star pace", () => {
  it("works out whole stars a day, counting a repo under a day old as one day", () => {
    expect(starPace(463, 6)).toBe(77);
    expect(starPace(80, 0)).toBe(80);
    expect(starPace(null, 6)).toBeNull();
    expect(starPace(463, null)).toBeNull();
  });

  it("hides a network repo read after its star burst, from its pace since it was made", () => {
    expect(ids(late)).toEqual(["activity-lure"]);
    expect(isHidden(guardFlags(late))).toBe(true);
    expect(lureFlag(late)?.detail).toContain("463 stars in 6 days (about 77 a day)");
  });

  it("still needs every other part of the lure shape", () => {
    expect(ids({ ...late, homepage: "https://example.com" })).toEqual([]);
    expect(ids({ ...late, ownerAgeDays: 400 })).toEqual([]);
    expect(ids({ ...late, repoAgeDays: 40 })).toEqual([]);
    expect(ids({ ...late, commits90d: 30 })).toEqual([]);
    expect(ids({ ...late, commits90d: null })).toEqual([]);
  });

  it("leaves a slow fresh repo alone: below the pace and no day jump", () => {
    const slow = { ...late, stars: (LURE_AVG_GAIN - 1) * 6 };
    expect(ids(slow)).toEqual([]);
    // Same totals, older repo: 463 stars over 10 days is 46 a day.
    expect(ids({ ...late, repoAgeDays: 10 })).toEqual([]);
  });

  it("uses the pace when the day gain was never measured, and keeps the day-jump wording when there is one", () => {
    expect(ids({ ...late, gain24h: null })).toEqual(["activity-lure"]);
    expect(lureFlag({ ...late, stars: null, gain24h: null })).toBeNull();
    expect(lureFlag({ ...late, gain24h: 94 })?.detail).toContain("+94 stars in a day");
  });
});

const NOW = Date.parse("2026-12-28T16:00:00Z");
const repo = (over: Partial<PrecheckRepo> = {}): PrecheckRepo => ({
  id: 1507873379,
  full_name: "b3lyaev60/waves-ssl-g-eq",
  homepage: "https://b3lyaev60.github.io/waves-ssl-g-eq/",
  gain_24h: 0,
  stars: 463,
  repo_created_at: "2026-12-22T10:00:00Z",
  flag_reasons: [],
  details: null,
  ...over,
});

describe("lure precheck pick", () => {
  it("picks a fresh look-alike with no stored details", () => {
    expect(lurePrecheckPick([repo()], new Map(), NOW).map((r) => r.id)).toEqual([1507873379]);
  });

  it("skips repos it can't help or that are settled", () => {
    const pick = (r: PrecheckRepo) => lurePrecheckPick([r], new Map(), NOW);
    expect(
      pick(repo({ details: { owner: { since: "2026-12-21" }, commits: { sampled: 9 } } })),
    ).toEqual([]);
    expect(pick(repo({ flag_reasons: [{ id: "manual-lure", label: "x", detail: "y" }] }))).toEqual(
      [],
    );
    expect(pick(repo({ homepage: "https://example.com" }))).toEqual([]);
    expect(pick(repo({ repo_created_at: "2026-10-01T00:00:00Z" }))).toEqual([]);
    expect(pick(repo({ stars: 120 }))).toEqual([]);
    expect(pick(repo({ repo_created_at: null }))).toEqual([]);
  });

  it("keeps a repo with only review-level flags in the pick", () => {
    const review = [{ id: "readme-crack", label: "x", detail: "y", level: "review" }];
    expect(lurePrecheckPick([repo({ flag_reasons: review })], new Map(), NOW)).toHaveLength(1);
  });

  it("waits 7 days before reading a repo again", () => {
    const r = repo();
    expect(lurePrecheckPick([r], new Map([[r.id, NOW - 3_600_000]]), NOW)).toEqual([]);
    expect(
      lurePrecheckPick([r], new Map([[r.id, NOW - LURE_PRECHECK_AGAIN_MS]]), NOW),
    ).toHaveLength(1);
  });

  it("reads at most the limit, most stars first", () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      repo({
        id: i + 1,
        full_name: `o${i}/r`,
        homepage: `https://o${i}.github.io/r/`,
        stars: 400 + i,
      }),
    );
    const picked = lurePrecheckPick(many, new Map(), NOW);
    expect(picked).toHaveLength(LURE_PRECHECK_LIMIT);
    expect(picked.map((r) => r.stars)).toEqual([409, 408, 407, 406]);
  });

  it("knows when stored details already hold the lure facts", () => {
    expect(hasLureFacts(null)).toBe(false);
    expect(hasLureFacts({ owner: { since: "2026-12-21" } })).toBe(false);
    expect(hasLureFacts({ owner: { since: "2026-12-21" }, commits: { sampled: 0 } })).toBe(true);
  });
});
