import type { GradeRow } from "@/lib/job-plan";
import { describe, expect, it } from "vitest";

import {
  budgeted,
  deferEnrich,
  deferQday,
  EARLY_PART,
  gradeDue,
  markSoon,
  GUARD_PART,
  readingsCap,
  staleFirst,
  stepsFor,
  unfinished,
} from "@/lib/job-plan";
import {
  DISCOVERY_GAP_SECONDS,
  EARLY_BATCH,
  EARLY_BUDGET_MS,
  ENRICH_BUDGET_MS,
  ENRICH_DEADLINE_MS,
  ENRICH_LIMIT,
  ENRICH_MIN_REMAINING_MS,
  ENRICH_REPO_MS,
  ENRICH_WIDTH,
  enrichPick,
  ENRICH_FROM_DAYS,
  GUARD_BUDGET_MS,
  GUARD_TICK_BUDGET_MS,
  guardBudgetAfterPublish,
  GUARD_WIDTH,
  READINGS_BUDGET_MS,
  READING_PARTS,
} from "@/lib/early.server";
import { TICK_ANSWER_MS } from "@/lib/tick-answer";

/** Host stops background work about this long after the 202 reply. */
const HOST_BACKGROUND_MS = 10_000;
/** Leave this much of the background window unused, so an in-flight item can still finish. */
const BACKGROUND_MARGIN_MS = 3_000;

describe("hourly job steps run in separate ticks", () => {
  it("runs discovery first on the main tick, then enrich and the sweep", () => {
    const main = stepsFor("signals", 0);
    expect(main).toEqual(["discovery", "enrich", "sweep"]);
    expect(main).not.toContain("guard");
    expect(main).not.toContain("early");
  });
  it("gives the guard its own readings tick, not shared with readings", () => {
    expect(stepsFor("readings", GUARD_PART)).toEqual(["ledger", "guard"]);
    expect(stepsFor("readings", GUARD_PART)).not.toContain("readings");
    expect(GUARD_PART).not.toBe(EARLY_PART);
    expect(GUARD_PART).toBeLessThan(READING_PARTS);
  });
  it("leaves Early Signal first on its tick, then that tick's readings", () => {
    expect(stepsFor("readings", EARLY_PART)).toEqual(["early", "readings"]);
    expect(EARLY_PART).toBeLessThan(READING_PARTS);
    expect(stepsFor("readings", 0)).toEqual(["grade", "readings"]);
    expect(stepsFor("readings", 5)).toEqual(["grade", "readings"]);
  });
  it("records sector history after the Q-Day scan, never before it", () => {
    expect(stepsFor("qday", 0)).toEqual(["grade", "history", "qday"]);
  });
  it("runs every step somewhere in the hour", () => {
    const all = new Set(
      [
        ...Array.from({ length: READING_PARTS }, (_, p) => stepsFor("readings", p)),
        stepsFor("signals", 0),
        stepsFor("qday", 0),
      ].flat(),
    );
    for (const s of [
      "grade",
      "readings",
      "guard",
      "early",
      "discovery",
      "sweep",
      "enrich",
      "qday",
      "ledger",
      "history",
    ])
      expect(all.has(s as never)).toBe(true);
  });
  it("keeps each readings tick at or below today's eighth of the catalogue", () => {
    expect(readingsCap(2552)).toBe(319);
    expect(readingsCap(2920)).toBe(365);
    expect(readingsCap(2552)).toBeLessThanOrEqual(Math.ceil(2552 / 8));
    expect(readingsCap(0)).toBe(0);
    const readingTicks = Array.from({ length: READING_PARTS }, (_, p) =>
      stepsFor("readings", p),
    ).filter((steps) => steps.includes("readings"));
    expect(readingTicks).toHaveLength(READING_PARTS - 1);
  });
});

describe("unfinished steps", () => {
  const now = Date.parse("2026-12-25T10:00:00Z");
  const min = 60_000;
  it("is quiet when the step finished after it started", () => {
    expect(unfinished(now - 60 * min, now - 59 * min, now)).toBe(false);
  });
  it("is quiet while a step may still be running", () => {
    expect(unfinished(now - 2 * min, null, now)).toBe(false);
  });
  it("flags a step that started and never finished", () => {
    expect(unfinished(now - 60 * min, now - 120 * min, now)).toBe(true);
    expect(unfinished(now - 60 * min, null, now)).toBe(true);
  });
  it("is quiet for a step that never ran", () => {
    expect(unfinished(null, null, now)).toBe(false);
  });
});

describe("Early Signal save order", () => {
  it("saves never-scored repos first, then the longest since scored", () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
    const scoredAt = new Map([
      [1, 300],
      [2, 100],
      [4, 200],
    ]);
    expect(staleFirst(rows, scoredAt).map((r) => r.id)).toEqual([3, 2, 4, 1]);
  });
  it("leaves the input list as it was", () => {
    const rows = [{ id: 2 }, { id: 1 }];
    staleFirst(rows, new Map([[2, 5]]));
    expect(rows.map((r) => r.id)).toEqual([2, 1]);
  });
  it("keeps Early Signal batching and budget as they were", () => {
    expect(EARLY_BATCH).toBe(250);
    expect(EARLY_BUDGET_MS).toBe(7000);
  });
});

describe("time-budgeted work", () => {
  it("does everything when there is time", async () => {
    const out = await budgeted([1, 2, 3, 4, 5], 2, 1000, async (n) => n * 2);
    expect(out.sort((a, b) => a - b)).toEqual([2, 4, 6, 8, 10]);
  });
  it("starts nothing new once the budget has passed", async () => {
    let t = 0;
    const out = await budgeted(
      [1, 2, 3, 4, 5, 6],
      2,
      100,
      async (n) => {
        t += 60; // each item takes 60ms of the clock
        return n;
      },
      () => t,
    );
    expect(out.length).toBeLessThan(6);
    expect(out.length).toBeGreaterThan(0);
  });
  it("handles an empty list", async () => {
    expect(await budgeted([], 4, 100, async (n: number) => n)).toEqual([]);
  });
  it("covers the rest next time: staleFirst then a short budget leaves the newer rows", async () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
    const checkedAt = new Map([
      [1, 400],
      [2, 100],
      [3, 300],
      [4, 200],
    ]);
    let t = 0;
    const first = await budgeted(
      staleFirst(rows, checkedAt),
      1,
      50,
      async (r) => {
        t += 40;
        return r.id;
      },
      () => t,
    );
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThan(rows.length);
    expect(first[0]).toBe(2);
    for (const id of first) checkedAt.set(id, 500);
    const second = staleFirst(rows, checkedAt).map((r) => r.id);
    expect(first).not.toContain(second[0]);
    expect(second.slice(0, rows.length - first.length).every((id) => !first.includes(id))).toBe(
      true,
    );
  });
});

describe("step budgets fit the host window", () => {
  it("keeps enrich, guard and readings budgets well under 10 s of background work", () => {
    expect(TICK_ANSWER_MS).toBe(1500);
    expect(ENRICH_BUDGET_MS).toBeLessThanOrEqual(HOST_BACKGROUND_MS - BACKGROUND_MARGIN_MS);
    expect(GUARD_BUDGET_MS).toBeLessThanOrEqual(HOST_BACKGROUND_MS - BACKGROUND_MARGIN_MS);
    expect(GUARD_TICK_BUDGET_MS).toBeLessThanOrEqual(HOST_BACKGROUND_MS - 2_000);
    expect(GUARD_TICK_BUDGET_MS).toBeGreaterThan(GUARD_BUDGET_MS);
    expect(guardBudgetAfterPublish(0)).toBe(GUARD_BUDGET_MS);
    expect(guardBudgetAfterPublish(3000)).toBe(5000);
    expect(guardBudgetAfterPublish(8000)).toBe(0);
    expect(READINGS_BUDGET_MS).toBeLessThanOrEqual(HOST_BACKGROUND_MS - BACKGROUND_MARGIN_MS);
    expect(ENRICH_LIMIT).toBe(4);
    expect(ENRICH_WIDTH).toBe(4);
    expect(ENRICH_WIDTH).toBe(ENRICH_LIMIT);
    expect(ENRICH_REPO_MS).toBe(3000);
    expect(ENRICH_DEADLINE_MS).toBe(4000);
    expect(ENRICH_MIN_REMAINING_MS).toBe(1000);
    expect(ENRICH_DEADLINE_MS).toBeLessThanOrEqual(HOST_BACKGROUND_MS - BACKGROUND_MARGIN_MS);
    expect(ENRICH_REPO_MS).toBeLessThan(ENRICH_DEADLINE_MS);
    expect(ENRICH_REPO_MS).toBeLessThan(ENRICH_BUDGET_MS);
    expect(GUARD_WIDTH).toBe(4);
  });
  it("sets the discovery gap to 19.5 hours", () => {
    expect(DISCOVERY_GAP_SECONDS).toBe(19.5 * 3600);
    expect(DISCOVERY_GAP_SECONDS).toBe(70_200);
  });
});

describe("enrich pick", () => {
  const row = (
    id: number,
    extra: Partial<{
      early_score: number | null;
      momentum: number;
      stars: number;
      ext_at: string | null;
    }> = {},
  ) => ({
    id,
    full_name: `o/r${id}`,
    owner: "o",
    repo_created_at: "2026-01-01T00:00:00Z",
    ext_at: extra.ext_at ?? null,
    early_score: extra.early_score ?? null,
    momentum: extra.momentum ?? 0,
    stars: extra.stars ?? 0,
  });
  it("keeps the score and momentum pick, and uses oldest ext_at only as a tiebreak", () => {
    const byScore = [
      row(1, { early_score: 80, ext_at: "2026-12-20T00:00:00Z" }),
      row(2, { early_score: 90, ext_at: "2026-12-26T00:00:00Z" }),
      row(3, { early_score: 90, ext_at: "2026-12-18T00:00:00Z" }),
    ];
    const byMomentum = [
      row(4, { momentum: 12, stars: 10, ext_at: "2026-12-10T00:00:00Z" }),
      row(5, { momentum: 20, stars: 4, ext_at: "2026-12-22T00:00:00Z" }),
      row(2, { early_score: 90, momentum: 1, stars: 1, ext_at: "2026-12-26T00:00:00Z" }),
    ];
    expect(enrichPick(byScore, byMomentum, 4).map((r) => r.id)).toEqual([3, 2, 5, 4]);
  });
});

describe("evidence is read before warm-up ends", () => {
  it("queues repos by score from day 6, one day before a call is possible", () => {
    expect(ENRICH_FROM_DAYS).toBe(6);
  });
});

describe("enrich waits when discovery ran in the same tick", () => {
  it("defers enrich on the hour the daily discovery run did its work", () => {
    expect(deferEnrich(true)).toBe(true);
  });
  it("runs enrich on every other hour", () => {
    expect(deferEnrich(false)).toBe(false);
  });
});

describe("deferQday", () => {
  it("waits when a history day was written or started", () => {
    expect(deferQday({ status: "recorded", day: "2026-12-15" })).toBe(true);
    expect(deferQday({ status: "out-of-time", day: "2026-12-15" })).toBe(true);
  });
  it("scans when history is up to date or failed", () => {
    expect(deferQday({ status: "up-to-date" })).toBe(false);
    expect(deferQday(undefined)).toBe(false);
  });
});

describe("gradeDue", () => {
  const mark = Date.parse("2026-12-23T05:25:03Z");
  const row = (over = {}) => ({
    called_at: "2026-12-23T05:25:03Z",
    stars_7d: null,
    checked_7d_at: null,
    stars_30d: null,
    checked_30d_at: null,
    ...over,
  });
  it("waits until the 7-day mark has passed", () => {
    expect(gradeDue([row()], mark + 7 * 86_400_000 - 1000)).toBe(false);
    expect(gradeDue([row()], mark + 7 * 86_400_000 + 1000)).toBe(true);
  });
  it("skips a Call already graded at 7 days until its 30-day mark", () => {
    const graded = row({ stars_7d: 3689, checked_7d_at: "2026-12-30T04:14:09Z" });
    expect(gradeDue([graded], mark + 8 * 86_400_000)).toBe(false);
    expect(gradeDue([graded], mark + 30 * 86_400_000 + 1000)).toBe(true);
  });
  it("counts a Call graded 'repo gone' (time set, no stars) as graded", () => {
    const gone = row({ checked_7d_at: "2026-12-30T05:25:03Z" });
    expect(gradeDue([gone], mark + 8 * 86_400_000)).toBe(false);
  });
  it("ignores a bad date", () => {
    expect(gradeDue([row({ called_at: "nope" })], mark + 40 * 86_400_000)).toBe(false);
  });
});

describe("markSoon", () => {
  const called = Date.parse("2026-12-23T05:25:03Z");
  const mark7 = called + 7 * 86_400_000;
  const row = (over: Partial<GradeRow> = {}): GradeRow => ({
    called_at: "2026-12-23T05:25:03Z",
    stars_7d: null,
    checked_7d_at: null,
    stars_30d: null,
    checked_30d_at: null,
    ...over,
  });
  it("reads within 15 minutes before the mark, not earlier and not after", () => {
    expect(markSoon(row(), mark7 - 16 * 60_000)).toBe(false);
    expect(markSoon(row(), mark7 - 14 * 60_000)).toBe(true);
    expect(markSoon(row(), mark7 - 1000)).toBe(true);
    expect(markSoon(row(), mark7)).toBe(false);
    expect(markSoon(row(), mark7 + 60_000)).toBe(false);
  });
  it("skips a graded 7-day mark but reads before the 30-day one", () => {
    const graded = row({ stars_7d: 3689, checked_7d_at: "2026-12-30T04:14:09Z" });
    expect(markSoon(graded, mark7 - 60_000)).toBe(false);
    expect(markSoon(graded, called + 30 * 86_400_000 - 60_000)).toBe(true);
  });
  it("ignores a bad date", () => {
    expect(markSoon(row({ called_at: "nope" }), mark7 - 60_000)).toBe(false);
  });
});
