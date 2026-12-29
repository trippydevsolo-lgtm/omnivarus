// Desktop Apps sector (28 Dec): apps you install on a computer, without pulling tools that only run on a Mac.
import { describe, expect, it } from "vitest";

import { sectorCoverage } from "@/lib/sector-coverage";
import { SECTOR_NAMES, guessSector, sweepSector, topicSector } from "@/lib/sectors";

describe("Desktop Apps sector", () => {
  it("comes after the older sectors, with two topic sweeps", () => {
    expect(SECTOR_NAMES.at(-2)).toBe("Desktop Apps");
    expect(sweepSector({ sector: "Desktop Apps", query: "topic:macos-app" }, ["macos-app"])).toBe(
      "Desktop Apps",
    );
  });

  it("places repos tagged as apps", () => {
    expect(topicSector(["macos-app", "swiftui"])).toBe("Desktop Apps");
    expect(topicSector(["desktop-app", "tauri"])).toBe("Desktop Apps");
    expect(topicSector(["electron-app"])).toBe("Desktop Apps");
    expect(topicSector(["menu-bar-app"])).toBe("Desktop Apps");
  });

  it("does not take macos or windows alone: CLI tools and libraries carry those too", () => {
    expect(topicSector(["macos"])).toBeNull();
    expect(topicSector(["windows", "cli"])).not.toBe("Desktop Apps");
    expect(guessSector(["macos", "terminal"], "Go")).toBe("Go");
  });

  it("lets a sector named by another sweep topic win", () => {
    expect(topicSector(["macos-app", "game-engine"])).toBe("GameDev");
    expect(topicSector(["desktop-app", "llm"])).toBe("LLMs");
  });

  it("leaves a Mac app for coding agents in Coding Agents", () => {
    expect(topicSector(["macos-app", "claude-code"])).toBe("Coding Agents");
  });

  it("sends Swift, Objective-C or Kotlin Mac apps here instead of Mobile", () => {
    expect(guessSector(["macos", "music-player", "swiftui"], "Swift")).toBe("Desktop Apps");
    expect(guessSector(["mac", "display"], "Objective-C")).toBe("Desktop Apps");
    expect(guessSector(["ios", "widget"], "Swift")).toBe("Mobile");
    expect(guessSector([], "Swift")).toBe("Mobile");
  });

  it("says plainly what it doesn't check", () => {
    const c = sectorCoverage("Desktop Apps");
    expect(c?.level).toBe("basic");
    expect(c?.notChecked).toMatch(/downloaded, installed or run/);
  });
});
