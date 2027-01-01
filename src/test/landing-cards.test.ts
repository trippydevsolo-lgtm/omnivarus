import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(`src/${file}`, "utf8");

describe("landing card system", () => {
  it("uses the matte card surface instead of the old panels and wells", () => {
    for (const f of [
      "routes/index.tsx",
      "components/open-source.tsx",
      "components/landing-called.tsx",
      "components/landing-safe.tsx",
    ]) {
      // Contributor avatars keep their small tile; every box and list around them is a card.
      const src = read(f).replaceAll('className="panel row-tap block"', "");
      expect(src, f).not.toMatch(/className="(panel|well|well-grid)[ "]/);
      expect(src, f).toMatch(/\bcard\b/);
    }
  });

  it("puts the hero window and the live dossier on cards (wells stay inside them)", () => {
    expect(read("components/hero-window.tsx")).toContain('className="card min-w-0"');
    expect(read("components/hero-dossier.tsx")).toContain('"hero-dossier card card-wide min-w-0"');
  });

  it("gives each offer a numbered tab and an outlined action in its footer", () => {
    const src = read("routes/index.tsx");
    expect(src).toContain('className="card-tab num"');
    expect(src).toContain('className="btn-cut min-h-11"');
  });

  it("translates the contributor commit count instead of adding an English s", () => {
    const src = read("components/open-source.tsx");
    expect(src).not.toContain("commit${");
    expect(src).toContain('"{n} commits"');
  });
});
