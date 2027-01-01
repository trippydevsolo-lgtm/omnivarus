import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The Open label on a whole-card link has a clip-path, which puts it above the card link's
// overlay. Without this rule, clicking Open did nothing (1 Jan 2027).
describe("btn-cut inside a card link", () => {
  it("lets clicks pass through a decorative Open label", () => {
    const css = readFileSync(resolve(__dirname, "../styles.css"), "utf8");
    expect(css).toMatch(/\.btn-cut\[aria-hidden="true"\]\s*\{\s*pointer-events:\s*none;/);
  });
});
