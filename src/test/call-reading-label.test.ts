import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(resolve(process.cwd(), "src", p), "utf8");
const LOCALES = ["af", "ar", "de", "es", "fr", "hi", "ja", "ko", "pt", "ru", "zh"];

describe("grade time label", () => {
  it("calls the time under a grade the star reading, not the grading moment", () => {
    for (const f of ["components/call-receipt.tsx", "components/already-called.tsx"]) {
      const src = read(f);
      expect(src).toContain('tr("Stars read {when}"');
      expect(src).not.toContain('"Graded {when}"');
    }
  });

  it("shows no reading time for a repo gone at its mark", () => {
    const src = read("components/already-called.tsx");
    expect(src).toMatch(/stars_30d === null\s*\?\s*null/);
    expect(src).toMatch(/stars_7d === null\s*\?\s*null/);
  });

  it("has the label in every locale, with its placeholder", () => {
    for (const c of LOCALES) {
      const m = JSON.parse(read(`i18n/locales/${c}.json`));
      expect(m["Stars read {when}"], c).toContain("{when}");
      expect(m["Graded {when}"], c).toBeUndefined();
    }
  });
});
