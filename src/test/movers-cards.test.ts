import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Weekly movers use the shared matte card surface, like the Screener.
const movers = readFileSync("src/routes/movers.tsx", "utf8");

describe("weekly movers cards", () => {
  it("each mover is a card with a rank tab, stats, and an Open action", () => {
    expect(movers).toContain('className="card row-tap h-full"');
    expect(movers).toContain('className="card-tab num"');
    expect(movers).toContain('className="card-stats');
    expect(movers).toContain('className="card-foot');
    expect(movers).toContain('className="btn-cut');
    expect(movers).not.toContain('className="panel mt-3"');
  });
  it("names wrap at the slash instead of being cut off", () => {
    expect(movers).toContain("<wbr />");
    expect(movers).not.toContain("truncate");
  });
  it("a Call shows as a signal tab, never magenta", () => {
    expect(movers).toMatch(/card-tab[^>]*\n?[^>]*data-tone="signal"/);
    expect(movers).not.toContain('data-tone="hot"');
  });
  it("selected sort and sector use the underline, not a plain green border", () => {
    expect(movers).toContain('"is-on border-signal"');
    expect(movers).not.toContain('"border-signal text-signal"');
  });
});
