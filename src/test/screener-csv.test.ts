import { describe, expect, it } from "vitest";

import { addView, parseViews, sameFilters, viewName, type SavedView } from "@/lib/saved-views";
import {
  CSV_HEADER,
  csvCell,
  csvFileName,
  parseCsvParams,
  toScreenerCsv,
  type CsvRow,
} from "@/lib/screener-csv";

const row = (o: Partial<CsvRow> = {}): CsvRow => ({
  full_name: "octo/cat",
  description: "A cat",
  sector: "DevTools",
  language: "Rust",
  license: "MIT",
  stars: 1200,
  forks: 30,
  v1h: 2,
  v24h: 40,
  v7d: 300,
  v1h_measured: true,
  v24h_measured: true,
  v7d_measured: false,
  momentum: 61.234,
  stars_per_day: 3.14159,
  repo_created_at: "2025-01-02T00:00:00Z",
  pushed_at: "2026-12-23T10:00:00Z",
  fetched_at: "2026-12-24T09:00:00Z",
  flagged: false,
  ...o,
});

describe("csvCell", () => {
  it("quotes commas, quotes and edge spaces", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(" x")).toBe('" x"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(12)).toBe("12");
  });
  it("defuses spreadsheet formulas in text", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("-x")).toBe("'-x");
    // Negative numbers stay numbers.
    expect(csvCell(-5)).toBe("-5");
  });
  it("flattens line breaks", () => {
    expect(csvCell("a\nb\r\nc")).toBe("a b c");
  });
});

describe("toScreenerCsv", () => {
  it("writes a header and one line per row with rank, links and measured marks", () => {
    const out = toScreenerCsv([row(), row({ full_name: "a/b", flagged: true })], "https://x.dev");
    expect(out.startsWith("\uFEFF")).toBe(true);
    const lines = out.slice(1).trimEnd().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(CSV_HEADER.join(","));
    const first = (lines[1] ?? "").split(",");
    expect(first[0]).toBe("1");
    expect(first[1]).toBe("octo/cat");
    expect(first[2]).toBe("https://x.dev/repo/octo/cat");
    expect(first[3]).toBe("https://github.com/octo/cat");
    expect(first[14]).toBe("estimated");
    expect(first[15]).toBe("61.2");
    expect(first[16]).toBe("3.14");
    expect(first[17]).toBe("2025-01-02");
    expect((lines[2] ?? "").split(",")[20]).toBe("yes");
  });
  it("leaves momentum empty when the repo has no growth evidence", () => {
    const out = toScreenerCsv(
      [
        row({
          stars: 0,
          v1h_measured: false,
          v24h_measured: false,
          v7d_measured: false,
          momentum: 0,
        }),
      ],
      "https://x.dev",
    );
    const first = out.slice(1).trimEnd().split("\r\n")[1]!.split(",");
    expect(first[15]).toBe("");
  });
});

describe("parseCsvParams", () => {
  it("reads Screener-style values and ignores junk", () => {
    const f = parseCsvParams(
      new URLSearchParams('sector="AI %26 Agents"&lang=Rust&asc=true&adult=1&sort=v24h'),
    );
    expect(f).toEqual({
      q: "",
      sector: "AI & Agents",
      lang: "Rust",
      sort: "v24h",
      asc: true,
      flagged: false,
      adult: true,
      label: "",
    });
    expect(parseCsvParams(new URLSearchParams("")).sort).toBe("momentum");
    // The radar tiles' label filter: the four labels pass, anything else is dropped.
    expect(parseCsvParams(new URLSearchParams('label="breakout"')).label).toBe("breakout");
    expect(parseCsvParams(new URLSearchParams("label=cooling")).label).toBe("cooling");
    expect(parseCsvParams(new URLSearchParams("label=hot")).label).toBe("");
    expect(parseCsvParams(new URLSearchParams(`q=${"x".repeat(200)}`)).q).toHaveLength(80);
  });
});

describe("csvFileName", () => {
  it("names the file after its filters and day", () => {
    expect(csvFileName({ sector: "AI & Agents", lang: "C++" }, "2026-12-24")).toBe(
      "omnivarus-screener-ai-agents-c-2026-12-24.csv",
    );
    expect(csvFileName({}, "2026-12-24")).toBe("omnivarus-screener-2026-12-24.csv");
  });
});

describe("saved views", () => {
  const base = {
    q: "",
    sector: "DevTools",
    lang: "",
    sort: "momentum",
    asc: false,
    flagged: false,
    adult: false,
  };
  const v = (id: string, o = {}): SavedView => ({ ...base, ...o, id, name: id, at: "" });

  it("replaces a view with the same filters and keeps the newest 12", () => {
    let list: SavedView[] = [];
    for (let i = 0; i < 14; i++) list = addView(list, v(`v${i}`, { q: String(i) }));
    expect(list).toHaveLength(12);
    expect(list[0]?.id).toBe("v13");
    list = addView(list, v("again", { q: "5" }));
    expect(list.filter((x) => x.q === "5")).toHaveLength(1);
    expect(list[0]?.id).toBe("again");
  });
  it("parses stored views safely", () => {
    expect(parseViews("not json")).toEqual([]);
    expect(parseViews(JSON.stringify([v("ok"), { id: 1 }]))).toHaveLength(1);
  });
  it("names and compares views", () => {
    expect(viewName({ ...base, lang: "Rust", asc: true }, () => "Momentum")).toBe(
      "DevTools · Rust · Momentum ↑",
    );
    expect(sameFilters(base, { ...base })).toBe(true);
    expect(sameFilters(base, { ...base, asc: true })).toBe(false);
  });
});

describe("csvHref", () => {
  it("leaves defaults out and keeps the Screener's names", async () => {
    const { csvHref } = await import("@/lib/screener-csv");
    const f = {
      q: "",
      sector: "",
      lang: "",
      sort: "momentum",
      asc: false,
      flagged: false,
      adult: false,
    };
    expect(csvHref(f)).toBe("/api/public/screener.csv");
    expect(csvHref({ ...f, sector: "AI & Agents", asc: true })).toBe(
      "/api/public/screener.csv?sector=AI+%26+Agents&asc=true",
    );
  });
});
