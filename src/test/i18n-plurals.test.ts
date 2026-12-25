import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { translate } from "@/i18n";
import { en } from "@/i18n/en";
import { isDraftLocale, isLocale, LOCALES, translationHelpUrl, type Locale } from "@/i18n/locales";
import { countOf, lookup, pluralForm, withPlurals } from "@/i18n/messages";

const DIR = join(__dirname, "../i18n/plurals");
const read = (code: string) =>
  JSON.parse(readFileSync(join(DIR, `${code}.json`), "utf8")) as Record<
    string,
    Record<string, string>
  >;
const locale = (code: string) =>
  JSON.parse(readFileSync(join(__dirname, `../i18n/locales/${code}.json`), "utf8")) as Record<
    string,
    string
  >;
const holes = (s: string) => new Set(s.match(/\{\w+\}/g) ?? []);

describe("plural forms", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".json"));
  it("exist only for shipped languages, with real forms and no invented placeholders", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const code = f.replace(".json", "");
      expect(isLocale(code), f).toBe(true);
      const allowed = new Set(new Intl.PluralRules(code).resolvedOptions().pluralCategories);
      for (const [text, forms] of Object.entries(read(code))) {
        const source = (en as Record<string, string>)[text] ?? text;
        for (const [form, value] of Object.entries(forms)) {
          expect(allowed.has(form as Intl.LDMLPluralRule), `${f} ${text} ${form}`).toBe(true);
          for (const h of holes(value))
            expect(holes(source).has(h), `${f} ${text} ${form}`).toBe(true);
        }
      }
    }
  });

  it("pick the Russian form by the count", () => {
    const ru = withPlurals(locale("ru"), read("ru"));
    const say = (n: number) => translate(ru, "ru", "{n} days ago", { n });
    expect(say(1)).toBe("1 день назад");
    expect(say(3)).toBe("3 дня назад");
    expect(say(5)).toBe("5 дней назад");
    expect(say(21)).toBe("21 день назад");
    expect(say(12)).toBe("12 дней назад");
  });

  it("pick the Arabic form, including one and two without the number", () => {
    const ar = withPlurals(locale("ar"), read("ar"));
    const say = (n: number) => translate(ar, "ar", "{count} posts", { count: n });
    expect(say(1)).toBe("منشور واحد");
    expect(say(2)).toBe("منشوران");
    expect(say(4)).toBe("4 منشورات");
    expect(say(11)).toBe("11 منشورًا");
    expect(say(100)).toBe("100 منشور");
  });

  it("read keyed texts and formatted numbers", () => {
    const ru = withPlurals(locale("ru"), read("ru"));
    expect(translate(ru, "ru", "status.repos", { count: "1\u00a0201" })).toBe(
      "1\u00a0201 репозиторий",
    );
    expect(translate(ru, "ru", "status.repos", { count: "3,004" })).toBe("3\u00a0004 репозитория");
    expect(countOf("status.repos", { count: "١٬٢٠٤" })).toBe(1204);
    expect(countOf("{from}–{to} of {total} repos", { from: 1, to: 25, total: 31 })).toBe(31);
    expect(countOf("Plain text", { x: 3 })).toBeNull();
  });

  it("fall back to the plain translation, then English", () => {
    const fr = withPlurals(
      { "{n} changes": "{n} changements" },
      { "{n} changes": { one: "{n} changement" } },
    );
    expect(translate(fr, "fr", "{n} changes", { n: 1 })).toBe("1 changement");
    expect(translate(fr, "fr", "{n} changes", { n: 4 })).toBe("4 changements");
    expect(translate({}, "fr", "{n} changes", { n: 4 })).toBe("4 changes");
    expect(lookup(fr, "{n} changes", pluralForm("fr", 9))).toBe("{n} changements");
  });

  it("are never matched as filled-in sentences", () => {
    const fr = withPlurals(
      { "{n} changes": "{n} changements" },
      { "{n} changes": { one: "{n} changement" } },
    );
    expect(lookup(fr, "7 changes")).toBe("7 changements");
  });
});

describe("hand-written words", () => {
  it("stay as written where the PR #52 run replaced them", () => {
    expect(locale("de")["Created"]).toBe("Erstellt");
    expect(locale("ru")["Stars/day"]).toBe("Звёзд/день");
    expect(locale("ja")["Created"]).toBe("作成");
    for (const code of ["ar", "de", "hi", "ja", "ko", "pt", "ru", "zh"]) {
      const fixes = JSON.parse(
        readFileSync(join(__dirname, `../../scripts/translation-fixes/${code}.json`), "utf8"),
      ) as Record<string, string>;
      expect(fixes["Created"], code).toBe(locale(code)["Created"]);
    }
  });
});

describe("machine-translation note", () => {
  it("is written by hand in every shipped language", () => {
    for (const l of LOCALES) {
      if (l.code === "en") continue;
      const m = locale(l.code);
      for (const k of ["lang.mtNote", "lang.mtHelp", "lang.hideNote", "lang.inProgress"])
        expect(m[k], `${l.code} ${k}`).toBeTruthy();
    }
    expect(locale("af")["lang.afNote"]).toBeTruthy();
  });
  it("marks only Afrikaans as in progress and links to the translation form", () => {
    expect(LOCALES.filter((l) => isDraftLocale(l.code as Locale)).map((l) => l.code)).toEqual([
      "af",
    ]);
    const url = new URL(translationHelpUrl("ru", "/calls"));
    expect(url.searchParams.get("template")).toBe("translation.yml");
    expect(url.searchParams.get("language")).toBe("Russian");
    expect(url.searchParams.get("page")).toBe("https://omnivarus.dev/calls");
  });
});

describe("English fallback on right-to-left pages", () => {
  it("adds an invisible left-to-right mark after closing punctuation, only when the text has no Arabic letters", () => {
    const ar = { "Hello.": "مرحبا." };
    expect(translate(ar, "ar", "Untranslated text." as never)).toBe("Untranslated text.\u200e");
    expect(translate(ar, "ar", "Hello." as never)).toBe("مرحبا.");
    expect(translate({}, "de", "Untranslated text." as never)).toBe("Untranslated text.");
  });
});

describe("formatted counts pick the right plural form", () => {
  it("reads each language's own digit grouping, not its group mark as a decimal", () => {
    expect(countOf("status.repos", { count: "1.204" }, "pt")).toBe(1204);
    expect(countOf("status.repos", { count: "1.000" }, "de")).toBe(1000);
    expect(countOf("status.repos", { count: "1,204" }, "en")).toBe(1204);
    expect(countOf("status.repos", { count: "1\u202f204" }, "fr")).toBe(1204);
    expect(countOf("status.repos", { count: (2381).toLocaleString("ru") }, "ru")).toBe(2381);
    expect(countOf("status.repos", { count: "1,5" }, "de")).toBe(1.5);
  });
  it("uses the plural for 1,000 and up in Portuguese and German", () => {
    for (const tag of ["pt", "de"] as const) {
      for (const n of [1000, 1204, 1999]) {
        const raw = translate({}, tag, "status.repos", { count: n });
        expect(countOf("status.repos", { count: n.toLocaleString(tag) }, tag)).toBe(n);
        expect(pluralForm(tag, n)).toBe("other");
        expect(raw).toBeTruthy();
      }
    }
  });
});

describe("en-US formatted counts in other languages (issue #68)", () => {
  it('reads "1,204" and "1,000" as whole numbers in pt, fr, ru, de and es', () => {
    for (const tag of ["pt", "fr", "ru", "de", "es"] as const) {
      expect(countOf("{count} forks so far", { count: "1,204" }, tag)).toBe(1204);
      expect(countOf("{count} forks so far", { count: "1,000" }, tag)).toBe(1000);
      expect(countOf("{count} forks so far", { count: "12,000" }, tag)).toBe(12000);
    }
  });
  it("picks the plural form for those counts", () => {
    for (const tag of ["pt", "fr", "de", "es"] as const) {
      expect(pluralForm(tag, countOf("{count} forks so far", { count: "1,204" }, tag)!)).toBe(
        "other",
      );
    }
    expect(pluralForm("ru", countOf("{count} forks so far", { count: "1,000" }, "ru")!)).toBe(
      "many",
    );
  });
  it("shows the plural text, not the singular, for 1,204 in Portuguese and French", () => {
    for (const [tag, written] of [
      ["pt", "1.204"],
      ["fr", "1\u202f204"],
    ] as const) {
      const msgs = withPlurals(locale(tag), read(tag));
      // The count is also rewritten in the page language's own grouping.
      expect(translate(msgs, tag, "{count} forks so far", { count: "1,204" })).toBe(
        read(tag)["{count} forks so far"]!["other"]!.replace("{count}", written),
      );
    }
  });
});
