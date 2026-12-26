import { describe, expect, it } from "vitest";

import {
  classifySignal,
  featuredBreakout,
  formatVelocity,
  formatMomentum,
  hasGrowthEvidence,
  licenseLabel,
  licenseShort,
  licenseTier,
  momentumScore,
  withoutStarlessEstimates,
} from "@/lib/signals";

describe("momentum", () => {
  it("weights the 1h window 3x, 24h 1.5x and 7d 0.5x", () => {
    expect(momentumScore(1, 0, 0)).toBe(3);
    expect(momentumScore(0, 1, 0)).toBe(1.5);
    expect(momentumScore(0, 0, 1)).toBe(0.5);
    expect(momentumScore(2, 4, 10)).toBe(17);
  });
});

describe("velocity labels", () => {
  it("marks estimates with ≈ and leaves measured values bare", () => {
    expect(formatVelocity(12.34, false)).toBe("≈+12.3%");
    expect(formatVelocity(1.234, true)).toBe("+1.23%");
    expect(formatVelocity(-0.5, true)).toBe("−0.50%");
  });
});

describe("signal labels", () => {
  const est = {
    v1h: 0,
    v1h_measured: false,
    v24h: 0,
    v24h_measured: false,
    v7d: 0,
    v7d_measured: false,
  };
  it("calls a repo cooling only when a measured 24h window fell", () => {
    expect(classifySignal({ ...est, momentum: 40, v24h: -1, v24h_measured: true })).toBe("COOLING");
    expect(classifySignal({ ...est, momentum: 40, v24h: -1 })).toBe("CLIMBING");
  });
  it("calls a repo a breakout only when measured windows alone reach 25", () => {
    // 1.5 x 20 = 30 from a measured 24h window
    expect(classifySignal({ ...est, momentum: 30, v24h: 20, v24h_measured: true })).toBe(
      "BREAKOUT",
    );
    // 3 x 9 = 27 from a measured 1h window
    expect(classifySignal({ ...est, momentum: 27, v1h: 9, v1h_measured: true })).toBe("BREAKOUT");
    // the same numbers as estimates never make a breakout
    expect(classifySignal({ ...est, momentum: 73.2, v1h: 0.6, v24h: 14.3, v7d: 100 })).toBe(
      "CLIMBING",
    );
    // measured part is 3 x 2 = 6; the rest of the score is an estimated 7d window
    expect(classifySignal({ ...est, momentum: 56, v1h: 2, v1h_measured: true, v7d: 100 })).toBe(
      "CLIMBING",
    );
  });
  it("gives a starless repo with no readings no estimate and no climbing label", () => {
    const starless = { ...est, stars: 0, momentum: 73.2, v1h: 0.6, v24h: 14.3, v7d: 100 };
    expect(hasGrowthEvidence(starless)).toBe(false);
    expect(classifySignal(starless)).toBe("STEADY");
    const cleaned = withoutStarlessEstimates(starless);
    expect([cleaned.momentum, cleaned.v1h, cleaned.v24h, cleaned.v7d]).toEqual([0, 0, 0, 0]);
    // one star, or one measured window, is evidence: the row is left as it is
    expect(withoutStarlessEstimates({ ...starless, stars: 1 }).momentum).toBe(73.2);
    expect(hasGrowthEvidence({ ...starless, v24h_measured: true })).toBe(true);
    expect(formatMomentum(cleaned)).toBeNull();
    expect(formatMomentum({ ...starless, stars: 1 })).toBe("73.2");
  });
  it("labels climbing and steady by momentum", () => {
    expect(classifySignal({ ...est, momentum: 5 })).toBe("CLIMBING");
    expect(classifySignal({ ...est, momentum: 4.9 })).toBe("STEADY");
  });
});

describe("license tiers", () => {
  it("groups declared SPDX identifiers", () => {
    expect(licenseTier("MIT")).toBe("Permissive");
    expect(licenseTier("Apache-2.0")).toBe("Permissive");
    expect(licenseTier("MPL-2.0")).toBe("Weak copyleft");
    expect(licenseTier("LGPL-3.0")).toBe("Weak copyleft");
    expect(licenseTier("AGPL-3.0")).toBe("Strong copyleft");
    expect(licenseTier("GPL-3.0")).toBe("Strong copyleft");
    expect(licenseTier("BUSL-1.1")).toBe("Source-available");
  });
  it("treats missing or unknown declarations as unspecified, never as permission", () => {
    expect(licenseTier(null)).toBe("Unspecified");
    expect(licenseTier("NOASSERTION")).toBe("Custom");
    expect(licenseTier("MIT")).toBe("Permissive");
  });
});

describe("licenseLabel", () => {
  it("explains missing and unrecognised licenses in plain words", () => {
    expect(licenseLabel(null)).toBe("No license file found");
    expect(licenseLabel("NOASSERTION")).toBe("Custom license: not a standard one GitHub can name");
    // Bun and Node.js: GitHub answers key "other", spdx NOASSERTION.
    expect(licenseShort("NOASSERTION")).toBe("Custom");
    expect(licenseShort(null)).toBe("None found");
    expect(licenseShort("MIT")).toBe("MIT");
    expect(licenseLabel("AGPL-3.0")).toBe("Declared license: AGPL-3.0");
  });
});

describe("featuredBreakout", () => {
  const base = {
    momentum: 80,
    v1h: 2,
    v1h_measured: true,
    v24h_measured: true,
    v7d_measured: true,
  };
  it("needs real star gains, not just percentages", () => {
    expect(featuredBreakout({ ...base, stars: 60, v24h: 100, v7d: 361 })).toBeNull();
  });
  it("needs every window measured", () => {
    expect(
      featuredBreakout({ ...base, stars: 5000, v24h: 10, v7d: 60, v1h_measured: false }),
    ).toBeNull();
  });
  it("returns stars gained in 7 days when it qualifies", () => {
    const g = featuredBreakout({ ...base, stars: 5000, v24h: 10, v7d: 100 });
    expect(g).toBe(2500);
  });
});
