import { describe, expect, it } from "vitest";

import { classifySignal, formatVelocity, licenseTier, momentumScore } from "@/lib/signals";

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
  it("calls a repo cooling only when a measured 24h window fell", () => {
    expect(classifySignal({ momentum: 40, v24h: -1, v24h_measured: true })).toBe("COOLING");
    expect(classifySignal({ momentum: 40, v24h: -1, v24h_measured: false })).toBe("BREAKOUT");
  });
  it("labels by momentum otherwise", () => {
    expect(classifySignal({ momentum: 25, v24h: 2, v24h_measured: true })).toBe("BREAKOUT");
    expect(classifySignal({ momentum: 5, v24h: 0, v24h_measured: false })).toBe("CLIMBING");
    expect(classifySignal({ momentum: 4.9, v24h: 0, v24h_measured: false })).toBe("STEADY");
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
    expect(licenseTier("NOASSERTION")).toBe("Unspecified");
  });
});
