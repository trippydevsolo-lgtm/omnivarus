import { describe, expect, it } from "vitest";

import { SECTOR_NAMES } from "@/lib/sectors";
import {
  previewStaged,
  SECTOR_CEILING,
  slotsLeft,
  STAGED_SECTORS,
  stagedMatches,
  type StageRepo,
} from "@/lib/staged-sectors";

const repo = (p: Partial<StageRepo>): StageRepo => ({
  id: 1,
  fullName: "a/b",
  stars: 10,
  sector: "Go",
  language: null,
  topics: [],
  ...p,
});

describe("staged sectors", () => {
  it("never reuses a live sector name", () => {
    for (const s of STAGED_SECTORS) expect(SECTOR_NAMES).not.toContain(s.name);
  });

  it("matches by topic, case-insensitively, or by language", () => {
    const net = STAGED_SECTORS.find((s) => s.name === "Privacy")!;
    const jvm = STAGED_SECTORS.find((s) => s.name.startsWith("JVM"))!;
    expect(stagedMatches(net, repo({ topics: ["Tor"] }))).toBe(true);
    expect(stagedMatches(net, repo({ topics: ["react"] }))).toBe(false);
    expect(stagedMatches(jvm, repo({ language: "Kotlin" }))).toBe(true);
  });

  it("counts where matches sit now and overlaps between staged sectors", () => {
    const [p] = previewStaged(
      [
        repo({ id: 1, stars: 2000, topics: ["audio", "privacy"] }),
        repo({ id: 2, stars: 5, sector: "Uncatalogued", topics: ["music"] }),
        repo({ id: 3, topics: ["react"] }),
      ],
      [
        STAGED_SECTORS.find((s) => s.name === "Audio & Music")!,
        STAGED_SECTORS.find((s) => s.name === "Privacy")!,
      ],
    );
    expect(p!.repos.map((r) => r.id)).toEqual([1, 2]);
    expect(p!.big).toBe(1);
    expect(p!.unsorted).toBe(1);
    expect(p!.from).toEqual([
      { sector: "Go", count: 1 },
      { sector: "Uncatalogued", count: 1 },
    ]);
    expect(p!.overlaps).toEqual([{ name: "Privacy", count: 1 }]);
  });

  it("says how many staged sectors must go to stay under the ceiling", () => {
    expect(SECTOR_CEILING).toBe(43);
    expect(slotsLeft(SECTOR_NAMES.length, 15)).toEqual({ left: 15, over: 0 });
    expect(slotsLeft(42, 2)).toEqual({ left: 1, over: 1 });
  });
});
