import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import de from "@/i18n/locales/de.json";

// The Q-Day clock and leaderboard use the shared matte card surface.
const read = (p: string) => readFileSync(p, "utf8");
const clock = read("src/routes/qday.index.tsx");
const board = read("src/routes/qday.leaderboard.tsx");

describe("Q-Day cards", () => {
  it("clock: dates, curve watch, standards and steps are cards", () => {
    expect(clock).toContain("<TileGrid card");
    expect(clock).toContain('className="card card-wide mt-14"');
    expect(clock).toContain('data-tone="warn"');
    // Magenta is kept for Breakout and Q-Day: the standards' tabs use it.
    expect(clock).toContain('data-tone="hot"');
    expect(clock).not.toContain("border-warn/50");
  });
  it("clock: the three steps are translated", () => {
    expect(clock).toContain('msg("Find it")');
    expect((de as Record<string, string>)["Find it"]).toBeTruthy();
  });
  it("leaderboard: note, tiles, groups, phone cards and table sit on cards", () => {
    expect(board).toContain("<TileGrid card");
    expect(board).toContain('className="card row-tap"');
    expect(board).toContain('className="card mt-4 hidden overflow-x-auto md:block"');
    expect(board).toContain("btn-cut min-h-11");
    expect(board).not.toMatch(/\btruncate\b/);
    expect(board).not.toContain("border-warn/50");
  });
});
