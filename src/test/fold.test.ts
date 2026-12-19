import { describe, expect, it } from "vitest";

import { hashId, opensFor } from "@/lib/fold";

describe("fold hash rules", () => {
  it("reads the id out of a hash", () => {
    expect(hashId("#labels")).toBe("labels");
    expect(hashId("labels")).toBe("labels");
    expect(hashId("")).toBe("");
    expect(hashId("#")).toBe("");
    expect(hashId("#people%20risk")).toBe("people risk");
    expect(hashId("#%E0%A4%A")).toBe("%E0%A4%A");
  });

  it("opens for its own id or for a target inside it, never for nothing", () => {
    expect(opensFor("trust", "trust", false)).toBe(true);
    expect(opensFor("scorecard", "trust", true)).toBe(true);
    expect(opensFor("code", "trust", false)).toBe(false);
    expect(opensFor("", "trust", true)).toBe(false);
  });
});
