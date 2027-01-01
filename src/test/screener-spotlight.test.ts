import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const spot = readFileSync("src/components/screener-spotlight.tsx", "utf8");
const screener = readFileSync("src/routes/screener.tsx", "utf8");
const safety = readFileSync("src/components/people-safety.tsx", "utf8");

describe("Screener spotlight and coverage card", () => {
  it("shows the owner's avatar and turns magenta only for a Breakout", () => {
    expect(spot).toContain("spot-avatar");
    expect(spot).toMatch(/hot \? "hot" : "signal"/);
    expect(screener).toContain("<ScreenerSpotlight repo={leader} />");
  });
  it("no longer tints every sorted cell", () => {
    expect(screener).not.toContain('"bg-signal/5"');
  });
  it("puts sector coverage on the card design with its level in the tab", () => {
    expect(safety).toContain('data-testid="coverage-card"');
    expect(safety).toContain("<SectorRing sector={sector} />");
  });
});
