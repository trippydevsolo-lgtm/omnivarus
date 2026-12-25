import { describe, expect, it } from "vitest";

import { budgeted, EARLY_PART, GUARD_PART, staleFirst, stepsFor, unfinished } from "@/lib/job-plan";
import { READING_PARTS } from "@/lib/early.server";

describe("hourly job steps run in separate ticks", () => {
  it("never chains the guard or Early Signal behind the evidence step", () => {
    const main = stepsFor("signals", 0);
    expect(main).toContain("enrich");
    expect(main).not.toContain("guard");
    expect(main).not.toContain("early");
  });
  it("gives the guard and Early Signal each their own readings tick", () => {
    expect(stepsFor("readings", GUARD_PART)).toEqual(["readings", "guard"]);
    expect(stepsFor("readings", EARLY_PART)).toEqual(["early", "readings"]);
    expect(GUARD_PART).not.toBe(EARLY_PART);
    expect(EARLY_PART).toBeLessThan(READING_PARTS);
    expect(stepsFor("readings", 0)).toEqual(["readings"]);
  });
  it("runs every step somewhere in the hour", () => {
    const all = new Set(
      [
        ...Array.from({ length: READING_PARTS }, (_, p) => stepsFor("readings", p)),
        stepsFor("signals", 0),
        stepsFor("qday", 0),
      ].flat(),
    );
    for (const s of ["readings", "guard", "early", "discovery", "sweep", "enrich", "qday"])
      expect(all.has(s as never)).toBe(true);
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
});
