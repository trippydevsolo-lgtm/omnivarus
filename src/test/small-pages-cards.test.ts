import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("small pages on the card design", () => {
  it("profile, contact, sign-in and 404 use cards with a tab, not the old panel", () => {
    for (const p of [
      "src/routes/profile.tsx",
      "src/routes/contact.tsx",
      "src/routes/auth.tsx",
      "src/components/not-found.tsx",
    ]) {
      const s = read(p);
      expect(s, p).toContain("card-tab");
      expect(s, p).not.toMatch(/className="panel[ "]/);
    }
  });
  it("error notes use a neutral outline, not red", () => {
    expect(read("src/routes/contact.tsx")).not.toContain("border-destructive");
    expect(read("src/routes/auth.tsx")).not.toContain("text-warn");
  });
  it("the sign-in failure note is translated", () => {
    expect(read("src/routes/auth.tsx")).toContain("{tr(error)}");
    const ar = JSON.parse(read("src/i18n/locales/ar.json"));
    expect(ar["Sign-in didn't complete. Please try again."]).toBeTruthy();
  });
  it("Rival dossier is no longer garbled", () => {
    for (const loc of ["ar", "hi", "ko", "zh"]) {
      const d = JSON.parse(read(`src/i18n/locales/${loc}.json`));
      expect(d["Rival dossier"]).not.toMatch(/Rval|dosier|Rival dossier|도스피어|争吵/);
    }
  });
});
