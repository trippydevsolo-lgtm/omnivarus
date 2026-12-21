import { describe, expect, it } from "vitest";

import { boardStatus, callProgress } from "./early";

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
    });
  });
  it("says how much confidence is missing when the score is over", () => {
    expect(boardStatus({ early_score: 71, early_conf: 55 }, null, NOW)).toEqual({
      kind: "conf",
      need: 5,
    });
  });
  it("treats missing numbers as zero", () => {
    expect(boardStatus({ early_score: null, early_conf: null }, null, NOW)).toEqual({
      kind: "score",
      need: 70,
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
