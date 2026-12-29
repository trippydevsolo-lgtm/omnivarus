// Add repo (29 Dec): a repo a member adds by name gets the same best-fit sector as any other
// repo found outside the sweeps, instead of always landing in Uncatalogued.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { guessSector, memberAddSector } from "@/lib/sectors";

describe("memberAddSector", () => {
  it("matches guessSector for the same repo", () => {
    const repo = {
      topics: ["macos-app", "swiftui"],
      language: "Swift",
      name: "x",
      description: null,
    };
    expect(memberAddSector(repo)).toBe(guessSector(repo.topics, repo.language, repo));
    expect(memberAddSector(repo)).toBe("Desktop Apps");
  });

  it("places a repo by language when no topic fits", () => {
    expect(memberAddSector({ topics: [], language: "Go" })).toBe("Go");
  });

  it("leaves a repo with nothing to go on unsorted", () => {
    expect(memberAddSector({ topics: null, language: null })).toBeNull();
  });

  it("is what Add repo saves, not a fixed null", () => {
    const src = readFileSync("src/lib/radar.server.ts", "utf8");
    expect(src).not.toContain("toRow(fresh, null)");
    expect(src).toContain("toRow(fresh, memberAddSector(fresh))");
  });
});
