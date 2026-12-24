import { describe, expect, it } from "vitest";

import { isSafeReturnPath } from "@/lib/return-path";
import { SWEEP_SEED_MS, SWEEP_STALE_MS, sweepIsDue } from "@/lib/sweep-gate";
import { allowRepoAdd } from "@/lib/repo-add-limit";
import { ADDS_PER_HOUR } from "@/lib/add-limit";

describe("sweepIsDue", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  const ago = (ms: number) => new Date(now - ms).toISOString();
  it("skips while the data is fresh", () =>
    expect(sweepIsDue({ refreshed_at: ago(10 * 60_000), step: 99 }, 10, now)).toBe(false));
  it("runs once the hourly schedule has missed a run", () =>
    expect(sweepIsDue({ refreshed_at: ago(SWEEP_STALE_MS + 1), step: 99 }, 10, now)).toBe(true));
  it("uses the short gap while seeding", () => {
    expect(sweepIsDue({ refreshed_at: ago(SWEEP_SEED_MS + 1), step: 2 }, 10, now)).toBe(true);
    expect(sweepIsDue({ refreshed_at: ago(5_000), step: 2 }, 10, now)).toBe(false);
  });
  it("falls back to the leases when state is missing or unreadable", () => {
    expect(sweepIsDue(null, 10, now)).toBe(true);
    expect(sweepIsDue({ refreshed_at: null, step: 99 }, 10, now)).toBe(true);
    expect(sweepIsDue({ refreshed_at: "not a date", step: 99 }, 10, now)).toBe(true);
  });
});

describe("isSafeReturnPath", () => {
  it("allows pages on this site", () => {
    for (const p of ["/watchlist", "/screener?lang=Rust", "/authors", "/repo/a/b#x"])
      expect(isSafeReturnPath(p)).toBe(true);
  });
  it("refuses other sites and tricks", () => {
    for (const p of ["//evil.example", "/\\evil.example", "https://evil.example", "evil", "/a\nb"])
      expect(isSafeReturnPath(p)).toBe(false);
  });
  it("refuses the sign-in page itself", () => {
    for (const p of ["/auth", "/auth/callback", "/auth?x=1"])
      expect(isSafeReturnPath(p)).toBe(false);
  });
});

describe("shared repo-add limit", () => {
  it("stops one account after the hourly cap, whichever path adds", () => {
    const id = `test-${Math.random()}`;
    for (let i = 0; i < ADDS_PER_HOUR; i += 1) expect(allowRepoAdd(id)).toBe(true);
    expect(allowRepoAdd(id)).toBe(false);
  });
});
