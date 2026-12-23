import { describe, expect, it } from "vitest";

import { matchSectorName, SECTOR_NAMES } from "@/lib/sectors";

describe("matchSectorName", () => {
  it("finds a sector from a lower-case or dashed address", () => {
    expect(matchSectorName("rust")).toBe("Rust");
    expect(matchSectorName("ai-agents")).toBe("AI & Agents");
    expect(matchSectorName("AI%20and%20Agents")).toBe("AI & Agents");
  });
  it("returns every real name unchanged", () => {
    for (const n of SECTOR_NAMES) expect(matchSectorName(n)).toBe(n);
  });
  it("gives up on unknown or empty names", () => {
    expect(matchSectorName("nope-not-a-sector")).toBeNull();
    expect(matchSectorName("---")).toBeNull();
    expect(matchSectorName("%E0%A4%A")).toBeNull();
  });
});
