import { describe, expect, it } from "vitest";
import { MIN_COVERAGE, coverageOf, earlyConfidence, earlyView } from "@/lib/early";
import { readingStale } from "@/lib/freshness";

const view = (score: number, days: number, coverage: number) =>
  earlyView({
    early_score: score,
    early_prev: null,
    early_days: days,
    early_conf: earlyConfidence(days, coverage),
  });

describe("Early Signal evidence floor", () => {
  it("works coverage back from the stored confidence", () => {
    for (const days of [7, 10, 14, 30])
      for (const c of [0.3, 0.45, 0.6, 0.85, 1])
        expect(coverageOf(earlyConfidence(days, c), days)).toBeCloseTo(c, 1);
  });

  it("hides the number below the floor", () => {
    expect(view(95, 20, 0.3).state).toBe("thin");
    expect(view(95, 20, 0.45).state).toBe("thin");
  });

  it("shows it at or above the floor", () => {
    expect(view(60, 20, MIN_COVERAGE).state).toBe("ready");
    expect(view(60, 9, 0.6).state).toBe("ready");
    expect(view(60, 20, 1).state).toBe("ready");
  });

  it("still warms up first", () => {
    expect(view(60, 3, 0.3).state).toBe("warming");
  });

  it("leaves a row with no stored confidence as before", () => {
    expect(
      earlyView({ early_score: 50, early_prev: null, early_days: 9, early_conf: null }).state,
    ).toBe("ready");
  });
});

describe("stale readings", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  it("flags readings over three hours old", () => {
    expect(readingStale("2026-12-25T08:30:00Z", now)).toBe(true);
    expect(readingStale("2026-12-25T10:00:00Z", now)).toBe(false);
    expect(readingStale("not a date", now)).toBe(false);
  });
});
