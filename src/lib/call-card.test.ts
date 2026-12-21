import { describe, expect, it } from "vitest";

import { callCardSvg } from "./og-card";

describe("callCardSvg", () => {
  const base = {
    n: 1,
    fullName: "tiann/iDroid",
    calledAt: "21 Dec 2026",
    score: 72,
    starsAtCall: "18.0K",
    starsNow: "18.2K",
    result7: "Due 28 Dec",
  };
  it("prints the call number, repo, score and an ungraded result as a due date", () => {
    const svg = callCardSvg(base);
    expect(svg).toContain("CALL #1");
    expect(svg).toContain("IDROID");
    expect(svg).toContain("tiann /");
    expect(svg).toContain(">72<");
    expect(svg).toContain("Due 28 Dec");
  });
  it("shows a dash when stars now are unknown and escapes names", () => {
    const svg = callCardSvg({ ...base, fullName: "a&b/c<d", starsNow: null });
    expect(svg).toContain("—");
    expect(svg).not.toContain("a&b");
    expect(svg).toContain("a&amp;b");
  });
});
