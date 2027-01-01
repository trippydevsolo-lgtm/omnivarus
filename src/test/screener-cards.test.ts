import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Screener repo cards and the signal leader use the shared matte card surface.
const bits = readFileSync("src/components/repo-bits.tsx", "utf8");
const card = bits.slice(
  bits.indexOf("export function RepoCard"),
  bits.indexOf("function sortStat"),
);
const screener = readFileSync("src/routes/screener.tsx", "utf8");

describe("Screener cards", () => {
  it("repo card is a card with a rank tab, hairline stats and a footer", () => {
    expect(card).toContain('className="card row-tap h-full"');
    expect(card).toContain('data-tone={hot ? "hot" : undefined}');
    expect(card).toContain("card-stats");
    expect(card).toContain("card-foot");
  });
  it("keeps magenta for Breakout only, with no old pink edge", () => {
    expect(card).not.toContain("hot-row");
  });
  it("Open is a 44px touch target and stays out of the tab order", () => {
    expect(card).toContain("tabIndex={-1}");
    expect(card).toContain("min-h-11 md:pointer-fine:min-h-9");
  });
  it("signal leader is a wide card whose name wraps at the slash", () => {
    const lead = screener.slice(screener.indexOf("{leader ? ("), screener.indexOf("<form"));
    expect(lead).toContain('className="card card-wide mt-8"');
    expect(lead).toContain("<wbr />");
    expect(lead).not.toContain("truncate");
  });
});
