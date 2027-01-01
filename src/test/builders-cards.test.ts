import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Builders page uses the shared matte card surface.
const read = (p: string) => readFileSync(p, "utf8");
const page = read("src/routes/authors.tsx");
const card = read("src/components/builder-card.tsx");
const followers = read("src/components/followers-board.tsx");

describe("Builders cards", () => {
  it("podium, ranking, rising, moves and Most followed render cards", () => {
    for (const src of [page, card, followers]) expect(src).toContain('"card');
    expect(page).toContain("card card-feature row-tap");
    expect(page).toContain('data-testid="rising-cards"');
    expect(page).toContain('data-testid="moves-cards"');
    expect(followers).toContain("<TileGrid card");
  });
  it("builder and repo names wrap instead of being cut off", () => {
    for (const src of [page, card, followers]) expect(src).not.toMatch(/\btruncate\b/);
  });
  it("the selected layout uses the underline and card actions are 44px on touch", () => {
    expect(page).toContain('"is-on border-signal"');
    for (const src of [page, card]) expect(src).toContain("min-h-11");
  });
});
