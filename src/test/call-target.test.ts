import { describe, expect, it } from "vitest";
import { HIT_30D, HIT_7D, callOutcome, targetStars } from "@/lib/early";
import { callMarker } from "@/lib/movers";

describe("Call target line", () => {
  it("is the fewest stars the grade counts as a hit", () => {
    for (let b = 1; b < 50_000; b++)
      for (const n of [HIT_7D, HIT_30D]) {
        const t = targetStars(b, n);
        expect(callOutcome(b, t, n)).toBe("hit");
        expect(callOutcome(b, t - 1, n)).toBe("miss");
      }
  });
  it("no longer sits a star too high on round numbers", () => {
    expect(targetStars(100, HIT_7D)).toBe(110);
    expect(
      callMarker({ called_at: "2026-12-21T11:41:12Z", stars_at_call: 18013 }, HIT_7D).bar,
    ).toBe(19815);
    expect(targetStars(1892, HIT_7D)).toBe(2082);
    expect(targetStars(9973, HIT_7D)).toBe(10971);
  });
});
