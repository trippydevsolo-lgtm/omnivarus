import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { en } from "@/i18n/en";
import { interpolate } from "@/i18n/format";
import { intlTag, isLocale, LOCALES, localeDir, localeFromCookie } from "@/i18n/locales";
import { lookup } from "@/i18n/messages";
import { timeAgo } from "@/lib/signals";

const DIR = join(__dirname, "../i18n/locales");
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
const tags = (s: string) => (s.match(/<\/?\d+>/g) ?? []).sort().join(",");
const CODE_LIKE =
  /^(npm|cargo|go|docker|make|bundle|mvn|java|\.\/gradlew|pip|python|yarn|pnpm|bun|deno)\b|^a an the and /;

describe("locales", () => {
  it("reads the language cookie and ignores anything else", () => {
    expect(localeFromCookie("a=1; omv_lang=fr; b=2")).toBe("fr");
    expect(localeFromCookie("omv_lang=xx")).toBe("en");
    expect(localeFromCookie("omv_lang=<script>")).toBe("en");
    expect(localeFromCookie(undefined)).toBe("en");
    expect(isLocale("ar")).toBe(true);
    expect(isLocale("klingon")).toBe(false);
  });
  it("ships 12 languages with Arabic right to left", () => {
    expect(LOCALES).toHaveLength(12);
    expect(localeDir("ar")).toBe("rtl");
    expect(localeDir("fr")).toBe("ltr");
    expect(intlTag("zh")).toBe("zh-CN");
  });
});

describe("messages", () => {
  it("falls back to English, then to the text itself", () => {
    expect(lookup({}, "nav.main")).toBe(en["nav.main"]);
    expect(lookup({ "Open the screener": "Ouvrir" }, "Open the screener")).toBe("Ouvrir");
    expect(lookup({}, "Plain English stays")).toBe("Plain English stays");
  });
  it("fills placeholders and leaves unknown ones visible", () => {
    expect(interpolate("page {page} of {pages}", { page: 2, pages: 9 })).toBe("page 2 of 9");
    expect(interpolate("hi {who}", {})).toBe("hi {who}");
  });
  it("formats relative time in the chosen language", () => {
    const now = Date.parse("2026-12-20T12:00:00Z");
    expect(timeAgo("2026-12-20T11:55:00Z", now)).toMatch(/5m/);
    expect(timeAgo("2026-12-20T11:55:00Z", now, "fr")).toMatch(/5/);
    expect(timeAgo("2026-12-20T11:55:00Z", now, "fr")).not.toMatch(/ago/);
  });
});

describe("translation files", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".json") && !f.startsWith("."));
  it("exist only for shipped languages", () => {
    for (const f of files) expect(isLocale(f.replace(".json", ""))).toBe(true);
  });
  it("keep every placeholder of the English", () => {
    for (const f of files) {
      const t = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>;
      for (const [k, v] of Object.entries(t)) {
        const source = (en as Record<string, string>)[k] ?? k;
        expect(holes(v), `${f} ${k}`).toBe(holes(source));
      }
    }
  });
  it("keep every rich-text tag of the English", () => {
    for (const f of files) {
      const t = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>;
      for (const [k, v] of Object.entries(t)) {
        const source = (en as Record<string, string>)[k] ?? k;
        expect(tags(v), `${f} ${k}`).toBe(tags(source));
      }
    }
  });
  it("never keep leftover mask tokens or empty strings", () => {
    for (const f of files) {
      const t = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>;
      for (const [k, v] of Object.entries(t)) {
        expect(v.trim(), `${f} ${k}`).not.toBe("");
        expect(v, `${f} ${k}`).not.toMatch(/\[\d+\]/);
      }
    }
  });
  it("translate every keyed chrome string", () => {
    for (const f of files) {
      const code = f.replace(".json", "");
      const t = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>;
      for (const k of Object.keys(en)) {
        if (k === "lang.afNote" && code !== "af") continue;
        expect(t[k], `${f} missing ${k}`).toBeTruthy();
      }
    }
  });
  it("cover the same site strings in every language", () => {
    const maps = files.map((f) => ({
      f,
      keys: new Set(
        Object.keys(JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>),
      ),
    }));
    const union = new Set(maps.flatMap((m) => [...m.keys]));
    for (const { f, keys } of maps) {
      const code = f.replace(".json", "");
      for (const k of union) {
        if (k === "lang.afNote" && code !== "af") continue;
        expect(keys.has(k), `${f} missing ${k}`).toBe(true);
      }
    }
  });
  it("never leaves Sponsor in a translation and always translates the home disclaimer", () => {
    const disclaimer = "Signals are not advice and scans are not security audits.";
    for (const f of files) {
      const t = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Record<string, string>;
      expect(t[disclaimer], `${f} missing ${disclaimer}`).toBeTruthy();
      // English that talks about sponsors (the Partners page) may keep the word; nothing else may.
      for (const [k, v] of Object.entries(t)) {
        if (/sponsor/i.test(k)) continue;
        expect(v, `${f} ${k}`).not.toMatch(/Sponsor/);
      }
    }
  });
});

describe("source catalogue", () => {
  it("does not treat command names as missing translations", () => {
    expect(CODE_LIKE.test("npm install")).toBe(true);
    expect(CODE_LIKE.test("Weekly movers")).toBe(false);
  });
});

describe("filled-in text", () => {
  it("matches a filled sentence back to its template and translates it", async () => {
    const { lookup } = await import("@/i18n/messages");
    const fr = {
      "{declared} of {n} workflows declare permissions":
        "{declared} sur {n} workflows déclarent des permissions",
      "Pinned actions": "Actions épinglées",
    };
    expect(lookup(fr, "3 of 5 workflows declare permissions")).toBe(
      "3 sur 5 workflows déclarent des permissions",
    );
    expect(lookup(fr, "Pinned actions")).toBe("Actions épinglées");
    expect(lookup(fr, "Something else entirely")).toBe("Something else entirely");
  });
});
