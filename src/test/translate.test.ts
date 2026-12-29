import { describe, expect, it } from "vitest";

import {
  GOOGLE_MAX_CHARS,
  autoTranslates,
  baseLang,
  googleTranslateUrl,
  pickDetected,
  sameLanguage,
  targetLanguage,
  translatePlan,
  translateTarget,
} from "@/lib/translate";

describe("translate control rules", () => {
  it("reads the visitor's first browser language, English when none", () => {
    expect(targetLanguage(["pt-BR", "en"])).toBe("pt");
    expect(targetLanguage(["", "de"])).toBe("de");
    expect(targetLanguage([])).toBe("en");
    expect(targetLanguage(undefined)).toBe("en");
    expect(baseLang("zh_Hant")).toBe("zh");
  });

  it("translates live text into the site language, and back to English on the English site", () => {
    expect(translateTarget("en")).toBe("en");
    expect(translateTarget("fr")).toBe("fr");
    expect(translateTarget("pt-BR")).toBe("pt");
    expect(translateTarget("")).toBe("en");
  });

  it("treats regional variants as the same language", () => {
    expect(sameLanguage("en-GB", "en")).toBe(true);
    expect(sameLanguage("en", "fr")).toBe(false);
    expect(sameLanguage("", "")).toBe(false);
  });

  it("ignores unsure or undetermined detections", () => {
    expect(pickDetected([{ detectedLanguage: "zh-Hans", confidence: 0.9 }])).toBe("zh");
    expect(pickDetected([{ detectedLanguage: "fr", confidence: 0.3 }])).toBeNull();
    expect(pickDetected([{ detectedLanguage: "und", confidence: 0.99 }])).toBeNull();
    expect(pickDetected([])).toBeNull();
  });

  it("translates on the device only when the browser detected and supports the pair", () => {
    expect(translatePlan({ source: "zh", target: "en", canTranslate: true })).toBe("device");
    expect(translatePlan({ source: "zh", target: "en", canTranslate: false })).toBe("google");
    expect(translatePlan({ source: null, target: "en", canTranslate: true })).toBe("google");
    expect(translatePlan({ source: "en", target: "en-US", canTranslate: true })).toBe("same");
  });

  it("builds a Google Translate link with auto-detect and a capped, encoded text", () => {
    const url = new URL(googleTranslateUrl("你好 & welcome", "pt-BR"));
    expect(url.origin).toBe("https://translate.google.com");
    expect(url.searchParams.get("sl")).toBe("auto");
    expect(url.searchParams.get("tl")).toBe("pt");
    expect(url.searchParams.get("text")).toBe("你好 & welcome");
    const long = new URL(googleTranslateUrl("word ".repeat(1000), "en")).searchParams.get("text")!;
    expect(long.length).toBeLessThanOrEqual(GOOGLE_MAX_CHARS);
    expect(long.endsWith("word")).toBe(true);
  });

  it("translates by itself only on the device, with a pack already there, for another language", () => {
    expect(autoTranslates({ source: "zh", target: "en", availability: "available" })).toBe(true);
    expect(autoTranslates({ source: "zh", target: "en", availability: "downloadable" })).toBe(
      false,
    );
    expect(autoTranslates({ source: "zh", target: "en", availability: "unavailable" })).toBe(false);
    expect(autoTranslates({ source: "en", target: "en", availability: "available" })).toBe(false);
    expect(autoTranslates({ source: null, target: "en", availability: "available" })).toBe(false);
    expect(autoTranslates({ source: "zh", target: "en", availability: null })).toBe(false);
  });
});
