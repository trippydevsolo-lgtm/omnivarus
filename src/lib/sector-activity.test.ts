import { describe, expect, it } from "vitest";

import { bandOf, sectorActivity, type ActivityInput } from "./sector-activity";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const ago = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const row = (p: Partial<ActivityInput> & { full_name: string }): ActivityInput => ({
  stars: 1000,
  v7d: null,
  v7d_measured: false,
  pushed_at: ago(1),
  archived: false,
  commits7d: "0",
  ...p,
});

describe("bandOf", () => {
  it("sorts repos into bands", () => {
    expect(bandOf(row({ full_name: "a", commits7d: "100" }), NOW)).toBe("busy");
    expect(bandOf(row({ full_name: "a", commits7d: "3" }), NOW)).toBe("some");
    expect(bandOf(row({ full_name: "a", commits7d: "0", pushed_at: ago(5) }), NOW)).toBe("quiet");
    expect(bandOf(row({ full_name: "a", commits7d: "0", pushed_at: ago(45) }), NOW)).toBe("stale");
    expect(bandOf(row({ full_name: "a", commits7d: "0", pushed_at: null }), NOW)).toBe("stale");
    expect(bandOf(row({ full_name: "a", archived: true, commits7d: null }), NOW)).toBe("archived");
  });
  it("never guesses a missing count", () => {
    expect(bandOf(row({ full_name: "a", commits7d: null }), NOW)).toBeNull();
  });
});

describe("sectorActivity", () => {
  const many = (n: number, c: string) =>
    Array.from({ length: n }, (_, i) => row({ full_name: `x/${c}${i}`, commits7d: c }));

  it("reads mostly active at 70% or more", () => {
    const a = sectorActivity([...many(7, "12"), ...many(3, "0")], NOW);
    expect(a.verdict).toBe("active");
    expect(a.bands.busy).toBe(7);
    expect(a.activeShare).toBeCloseTo(0.7);
  });
  it("reads mixed between 40% and 70%", () => {
    expect(sectorActivity([...many(5, "2"), ...many(5, "0")], NOW).verdict).toBe("mixed");
  });
  it("reads quiet under 40%", () => {
    expect(sectorActivity([...many(3, "2"), ...many(7, "0")], NOW).verdict).toBe("quiet");
  });
  it("gives no verdict under 10 known repos, and leaves unknown out", () => {
    const a = sectorActivity([...many(9, "20"), row({ full_name: "u/1", commits7d: null })], NOW);
    expect(a.known).toBe(9);
    expect(a.tracked).toBe(10);
    expect(a.verdict).toBe("insufficient");
  });
  it("counts stars going to repos with no commits this week", () => {
    const a = sectorActivity(
      [
        ...many(9, "20"),
        row({ full_name: "q/riser", commits7d: "0", v7d: 100, v7d_measured: true, stars: 2000 }),
        row({ full_name: "b/busy", commits7d: "50", v7d: 100, v7d_measured: true, stars: 2000 }),
        row({ full_name: "q/unmeasured", commits7d: "0", v7d: 100, v7d_measured: false }),
      ],
      NOW,
    );
    expect(a.gainedQuiet).toBe(1000);
    expect(a.gained).toBe(2000);
    expect(a.quietRisers).toEqual([{ full_name: "q/riser", gained: 1000 }]);
  });
});
