import { describe, expect, it } from "vitest";

import { translate } from "@/i18n";
import { countOf, lookup } from "@/i18n/messages";
import { formatNumber, localizeValue, localizeVars } from "@/i18n/number";

describe("counts in the page language", () => {
  it("groups digits the way each language does", () => {
    expect(formatNumber(1204, "en")).toBe("1,204");
    expect(formatNumber(1204, "de")).toBe("1.204");
    expect(formatNumber(1204, "pt")).toBe("1.204");
    expect(formatNumber(1204, "fr")).toBe("1\u202f204");
    expect(formatNumber(1204, "ru")).toBe("1\u00a0204");
    // Spanish leaves four-digit numbers ungrouped.
    expect(formatNumber(1204, "es")).toBe("1204");
    expect(formatNumber(12000, "es")).toBe("12.000");
    // Hindi groups lakhs: 12,04,567.
    expect(formatNumber(1204567, "hi")).toBe("12,04,567");
    expect(formatNumber(2309, "zh-CN")).toBe("2,309");
  });

  it("always writes Latin digits, so server and browser match", () => {
    expect(formatNumber(1204, "ar")).toMatch(/^1\D?204$/);
    expect(formatNumber(1204567, "ar")).not.toMatch(/[\u0660-\u0669]/);
  });

  it("rewrites en-US counts handed to a text, and nothing else", () => {
    expect(localizeValue("1,204", "de")).toBe("1.204");
    expect(localizeValue("+12,000", "de")).toBe("+12.000");
    expect(localizeValue("-3,500", "fr")).toBe("-3\u202f500");
    expect(localizeValue("1,204", "en")).toBe("1,204");
    // A raw number may be a year or a Call number: never grouped.
    expect(localizeValue(2026, "de")).toBe(2026);
    expect(localizeValue("2026", "de")).toBe("2026");
    expect(localizeValue("1.5", "de")).toBe("1.5");
    expect(localizeValue("owner/repo", "de")).toBe("owner/repo");
    expect(localizeVars({ n: "1,204", name: "a,b" }, "pt")).toEqual({ n: "1.204", name: "a,b" });
  });

  it("fills translated texts with the page language's counts", () => {
    expect(translate({}, "de", "{count} forks so far", { count: "1,204" })).toBe(
      "1.204 forks so far",
    );
    expect(translate({}, "en", "{count} forks so far", { count: "1,204" })).toBe(
      "1,204 forks so far",
    );
    // A bare count passed to t() (a table cell) follows too.
    expect(lookup({}, "1,204", undefined, "de")).toBe("1.204");
  });

  it("still reads the plural count from every rewritten form", () => {
    for (const tag of ["pt", "fr", "ru", "de", "es", "hi", "ar"]) {
      for (const n of [1204, 1000, 12000, 1204567]) {
        expect(countOf("{count} forks so far", { count: formatNumber(n, tag) }, tag)).toBe(n);
      }
    }
  });
});
