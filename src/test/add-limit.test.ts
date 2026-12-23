import { describe, expect, it } from "vitest";

import { createAddLimit } from "@/lib/add-limit";

describe("createAddLimit", () => {
  it("allows up to the hourly cap per account, then refuses", () => {
    let t = 0;
    const allow = createAddLimit({ max: 3, now: () => t });
    expect([allow("a"), allow("a"), allow("a"), allow("a")]).toEqual([true, true, true, false]);
    // Another account has its own allowance.
    expect(allow("b")).toBe(true);
    t = 3_600_001;
    expect(allow("a")).toBe(true);
  });

  it("forgets the oldest accounts past its size cap", () => {
    const allow = createAddLimit({ max: 1, users: 2, now: () => 0 });
    allow("a");
    allow("b");
    allow("c");
    // "a" was dropped, so it starts fresh.
    expect(allow("a")).toBe(true);
  });
});
