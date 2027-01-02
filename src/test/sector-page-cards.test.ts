// Sector pages on the card design (2 Jan 2027): the five question boxes, Loudest signals and the
// side sections sit on `card`, not the old `panel` box, and repo and builder names wrap instead of
// being cut off.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const files = [
  "src/components/sector-breadth.tsx",
  "src/components/sector-activity.tsx",
  "src/components/sector-builders.tsx",
  "src/components/sector-newcomers.tsx",
  "src/components/sector-history.tsx",
  "src/routes/sector.$name.tsx",
];

describe("sector page cards", () => {
  for (const f of files) {
    it(`${f} uses the card surface`, () => {
      const src = readFileSync(f, "utf8");
      expect(src).not.toMatch(/className="panel[ "]/);
      expect(src).toMatch(/className="card[ "]/);
      expect(src).not.toMatch(/\btruncate\b/);
    });
  }
});
