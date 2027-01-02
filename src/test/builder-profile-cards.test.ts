// Builder profile on the card design (2 Jan 2027): the right-column sections sit on `card`, not the
// old `panel` box, and repo names wrap instead of being cut off.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const files = [
  "src/components/builder-calls.tsx",
  "src/components/builder-growth.tsx",
  "src/components/builder-upkeep.tsx",
  "src/components/builder-moves.tsx",
  "src/components/builder-followers.tsx",
  "src/components/builder-licences.tsx",
  "src/components/builder-committers.tsx",
  "src/components/builder-sector-rank.tsx",
  "src/components/builder-repos.tsx",
  "src/routes/author.$login.tsx",
];

describe("builder profile cards", () => {
  for (const f of files) {
    it(`${f} uses the card surface`, () => {
      const src = readFileSync(f, "utf8");
      expect(src).not.toMatch(/className="panel[ "]/);
      expect(src).toMatch(/className="card[ "]/);
      expect(src).not.toMatch(/\btruncate\b/);
    });
  }
});
