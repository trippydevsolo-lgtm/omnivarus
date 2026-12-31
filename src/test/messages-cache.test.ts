import { describe, expect, it } from "vitest";
import { cachedMessages, ensureMessages } from "@/i18n/messages";

describe("language strings cache", () => {
  it("has nothing before a language loads, then its strings", async () => {
    expect(cachedMessages("de")["chrome.skip"]).toBeUndefined();
    await ensureMessages("de");
    expect(cachedMessages("de")["chrome.skip"]).toBe("Zum Hauptinhalt springen");
  });
  it("needs nothing for English", async () => {
    await ensureMessages("en");
    expect(cachedMessages("en")).toEqual({});
  });
});
