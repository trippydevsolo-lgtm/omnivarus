// The Screener's ?label= filter and the home radar tiles that link to it. The stored column must
// use the same rule as the badges (classifySignal) and signal_counts(), or the tile count and the
// filtered list would disagree.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { csvHref } from "@/lib/screener-csv";
import { sameFilters } from "@/lib/saved-views";
import { SIGNAL_LABELS } from "@/lib/signal-labels";

const sql = readFileSync("drizzle/migrations/0060_signal_label_column.sql", "utf8");
const base = {
  q: "",
  sector: "",
  lang: "",
  sort: "momentum",
  asc: false,
  flagged: false,
  adult: false,
};

describe("signal label filter", () => {
  it("stores one label per repo with the badge thresholds", () => {
    expect(sql).toMatch(/generated always as/i);
    expect(sql).toContain("v24h_measured and v24h < 0 then 'cooling'");
    expect(sql).toContain(">= 25 then 'breakout'");
    expect(sql).toContain("momentum >= 5 then 'climbing'");
    expect(sql).toContain("else 'steady'");
    for (const l of SIGNAL_LABELS) expect(sql).toContain(`'${l}'`);
  });

  it("carries the label into CSV downloads and saved views", () => {
    expect(csvHref({ ...base, label: "climbing" })).toBe("/api/public/screener.csv?label=climbing");
    expect(csvHref(base)).toBe("/api/public/screener.csv");
    expect(sameFilters({ ...base, label: "breakout" }, base)).toBe(false);
    // Views saved before the filter existed have no label and still match an unfiltered screen.
    expect(sameFilters(base, { ...base, label: "" })).toBe(true);
  });

  it("home radar tiles link to the filtered Screener", () => {
    const home = readFileSync("src/routes/index.tsx", "utf8");
    expect(home).toMatch(/to="\/screener"\s+search=\{\{ label: label\.toLowerCase\(\)/);
  });
});
