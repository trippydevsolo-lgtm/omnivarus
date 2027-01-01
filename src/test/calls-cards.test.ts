import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The rest of the Calls pages use the shared matte card surface.
const read = (p: string) => readFileSync(p, "utf8");
const board = read("src/components/call-board.tsx");
const called = read("src/components/already-called.tsx");
const results = read("src/routes/calls_.results.tsx");
const finds = read("src/components/sweep-finds.tsx");
const proof = read("src/components/calls-proof.tsx");
const evidence = read("src/routes/calls_.evidence.tsx");
const css = read("src/styles.css");

describe("Calls cards", () => {
  it("every remaining Calls page renders cards", () => {
    for (const src of [board, called, results, finds, proof, evidence])
      expect(src).toContain('className="card');
  });
  it("repo names wrap at the slash instead of being cut off", () => {
    for (const src of [board, called, results, finds, evidence]) {
      expect(src).toContain("<wbr />");
      expect(src).not.toMatch(/className="[^"]*\btruncate\b[^"]*font-mono/);
    }
  });
  it("red is kept for a Miss and magenta is not used for the board", () => {
    expect(css).toContain('.card-tab[data-tone="miss"]');
    expect(called).toContain('"miss"');
    expect(results).toContain('"miss"');
    expect(board).not.toContain("hot-row");
    expect(board).not.toContain('data-tone="hot"');
  });
  it("selected filters use the underline", () => {
    expect(board).toContain('"is-on border-signal"');
    expect(results).toContain('"is-on border-signal"');
  });
  it("card actions are 44px on touch", () => {
    for (const src of [board, called, results, finds, proof]) expect(src).toContain("min-h-11");
  });
});
