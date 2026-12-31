import { describe, expect, it } from "vitest";

import { boardStatus, callProgress, evidencePoints } from "./early";

const NOW = Date.parse("2026-12-21T12:00:00Z");

describe("boardStatus", () => {
  it("shows a recent call instead of a gap", () => {
    const s = boardStatus({ early_score: 72, early_conf: 70 }, "2026-12-21T05:00:00Z", NOW);
    expect(s.kind).toBe("called");
    if (s.kind === "called") expect(s.again.startsWith("2027-01-20")).toBe(true);
  });
  it("ignores a call older than 30 days", () => {
    expect(boardStatus({ early_score: 75, early_conf: 70 }, "2026-11-01T00:00:00Z", NOW).kind).toBe(
      "over",
    );
  });
  it("says how many points a repo is short", () => {
    expect(boardStatus({ early_score: 61, early_conf: 80 }, null, NOW)).toEqual({
      kind: "score",
      need: 9,
      confNeed: null,
      evidence: null,
    });
  });
  it("names the confidence gap too when both are short, so 1 point to go is not the whole story", () => {
    expect(boardStatus({ early_score: 69, early_conf: 55, early_days: 7.08 }, null, NOW)).toEqual({
      kind: "score",
      need: 1,
      confNeed: 5,
      evidence: 60,
    });
  });
  it("says how much confidence is missing when the score is over", () => {
    expect(boardStatus({ early_score: 71, early_conf: 55 }, null, NOW)).toEqual({
      kind: "conf",
      need: 5,
      evidence: null,
    });
  });
  it("says how much of the formula has evidence when confidence is short", () => {
    // Day 7: 25 points from days watched, 30 from 60 of 100 evidence points.
    expect(boardStatus({ early_score: 70, early_conf: 55, early_days: 7.08 }, null, NOW)).toEqual({
      kind: "conf",
      need: 5,
      evidence: 60,
    });
  });
  it("treats missing numbers as zero", () => {
    expect(boardStatus({ early_score: null, early_conf: null }, null, NOW)).toEqual({
      kind: "score",
      need: 70,
      confNeed: 60,
      evidence: null,
    });
  });
});

describe("callProgress", () => {
  it("measures the share of the target reached so far", () => {
    const p = callProgress(1000, 1050, 0.1);
    expect(p?.toTarget).toBeCloseTo(0.5);
  });
  it("caps at the target and floors at zero", () => {
    expect(callProgress(1000, 1300, 0.1)?.toTarget).toBe(1);
    expect(callProgress(1000, 900, 0.1)?.toTarget).toBe(0);
  });
  it("has nothing to say without a current count", () => {
    expect(callProgress(1000, null, 0.1)).toBeNull();
  });
});

describe("evidencePoints", () => {
  it("works the evidence share back from confidence and days, snapped to 5", () => {
    expect(evidencePoints({ early_conf: 55, early_days: 7 })).toBe(60);
    expect(evidencePoints({ early_conf: 93, early_days: 17.2 })).toBe(85);
    expect(evidencePoints({ early_conf: 52, early_days: 6.21 })).toBe(60);
  });
  it("is null without the days watched or a confidence", () => {
    expect(evidencePoints({ early_conf: 55 })).toBeNull();
    expect(evidencePoints({ early_conf: null, early_days: 7 })).toBeNull();
  });
});
