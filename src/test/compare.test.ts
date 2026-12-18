import { describe, expect, it } from "vitest";

import { busFactor, setupMinutes, verdicts, type CompareInput } from "@/lib/compare";

const repo = (name: string, over: Partial<CompareInput> = {}): CompareInput => ({
  name,
  measured: null,
  topShare: null,
  commits7d: null,
  daysSincePush: null,
  licenseTier: "Unspecified",
  securityPolicy: null,
  dependencyUpdates: null,
  pqScore: null,
  setupMinutes: null,
  ...over,
});

describe("compare", () => {
  it("bus factor is the fewest authors covering half the commits", () => {
    expect(busFactor([60, 30, 10], 100)).toBe(1);
    expect(busFactor([30, 30, 20, 20], 100)).toBe(2);
    expect(busFactor([], 0)).toBeNull();
  });

  it("reads the first number of a setup time", () => {
    expect(setupMinutes("5–15 min")).toBe(5);
    expect(setupMinutes("30+ min")).toBe(30);
  });

  it("speed only counts measured growth", () => {
    expect(verdicts([repo("a"), repo("b")]).speed).toEqual({
      winner: null,
      text: "Too early to call: no clear measured growth yet.",
    });
    expect(verdicts([repo("a", { measured: 0.4 }), repo("b")]).speed.winner).toBeNull();
    expect(
      verdicts([repo("a", { measured: 12 }), repo("b", { measured: 30 }), repo("c")]).speed.winner,
    ).toBe("b");
    expect(verdicts([repo("a", { measured: 12 }), repo("b", { measured: 12 })]).speed).toEqual({
      winner: null,
      text: "Level: no repo is clearly ahead.",
    });
  });

  it("stability, safety and setup pick a single leader", () => {
    const v = verdicts([
      repo("a", {
        topShare: 90,
        commits7d: 5,
        daysSincePush: 2,
        licenseTier: "Permissive",
        securityPolicy: true,
        dependencyUpdates: true,
        pqScore: 80,
        setupMinutes: 30,
      }),
      repo("b", {
        topShare: 40,
        commits7d: 5,
        daysSincePush: 2,
        licenseTier: "Strong copyleft",
        securityPolicy: false,
        dependencyUpdates: false,
        setupMinutes: 5,
      }),
    ]);
    expect(v.stability.winner).toBe("b");
    expect(v.safety.winner).toBe("a");
    expect(v.safety.text).toContain("4 of 4");
    expect(v.setup.winner).toBe("b");
  });
});
