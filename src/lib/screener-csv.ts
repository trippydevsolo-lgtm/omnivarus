import { SIGNAL_LABELS, type SignalLabel } from "./signal-labels";
// Screener CSV download: the rows the Screener shows for the current filters, as a spreadsheet.
// Public stored readings only. Nothing about who watched or voted is included.
import type { ScreenerFilters } from "./saved-views";
import { hasGrowthEvidence } from "./signals";

/** Most rows one download holds (10 Screener pages of 50). */
export const CSV_MAX_ROWS = 500;

export type CsvRow = {
  full_name: string;
  description: string | null;
  sector: string | null;
  language: string | null;
  license: string | null;
  stars: number;
  forks: number;
  v1h: number;
  v24h: number;
  v7d: number;
  v1h_measured: boolean;
  v24h_measured: boolean;
  v7d_measured: boolean;
  momentum: number;
  stars_per_day: number | null;
  repo_created_at: string | null;
  pushed_at: string | null;
  fetched_at: string | null;
  flagged: boolean;
};

export const CSV_HEADER = [
  "rank",
  "repo",
  "omnivarus_url",
  "github_url",
  "sector",
  "language",
  "license",
  "stars",
  "forks",
  "growth_1h_pct",
  "growth_1h_measured",
  "growth_24h_pct",
  "growth_24h_measured",
  "growth_7d_pct",
  "growth_7d_measured",
  "momentum",
  "stars_per_day",
  "created",
  "last_push",
  "last_reading",
  "flagged",
  "description",
] as const;

/**
 * One CSV cell. Text that a spreadsheet would run as a formula (starting with = + - @, tab or
 * carriage return) gets a leading apostrophe, since descriptions are written by repo owners.
 */
export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "number" ? (Number.isFinite(v) ? String(v) : "") : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  s = s.replace(/\r?\n|\r/g, " ");
  return /[",]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export function toScreenerCsv(rows: CsvRow[], origin: string, offset = 0): string {
  const lines = [CSV_HEADER.join(",")];
  rows.forEach((r, i) => {
    const [owner, name] = r.full_name.split("/");
    lines.push(
      [
        offset + i + 1,
        r.full_name,
        `${origin}/repo/${encodeURIComponent(owner ?? "")}/${encodeURIComponent(name ?? "")}`,
        `https://github.com/${r.full_name}`,
        r.sector,
        r.language,
        r.license,
        r.stars,
        r.forks,
        round(r.v1h, 2),
        r.v1h_measured ? "yes" : "estimated",
        round(r.v24h, 2),
        r.v24h_measured ? "yes" : "estimated",
        round(r.v7d, 2),
        r.v7d_measured ? "yes" : "estimated",
        hasGrowthEvidence(r) ? round(r.momentum) : null,
        r.stars_per_day === null ? null : round(r.stars_per_day, 2),
        r.repo_created_at?.slice(0, 10) ?? null,
        r.pushed_at?.slice(0, 10) ?? null,
        r.fetched_at ?? null,
        r.flagged ? "yes" : "no",
        r.description,
      ]
        .map(csvCell)
        .join(","),
    );
  });
  // Excel needs the byte-order mark to read UTF-8 names and descriptions correctly.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** File name for a download: omnivarus-screener[-sector][-language]-YYYY-MM-DD.csv */
export function csvFileName(
  f: { sector?: string; lang?: string; label?: string },
  day: string,
): string {
  const slug = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 30);
  const parts = [
    "omnivarus-screener",
    f.label,
    f.sector && slug(f.sector),
    f.lang && slug(f.lang),
    day,
  ];
  return `${parts.filter(Boolean).join("-")}.csv`;
}

/** Reads Screener filters from a download URL. Booleans accept true/1 as the Screener writes them. */
export function parseCsvParams(sp: URLSearchParams) {
  const str = (k: string, max: number) => {
    let v = sp.get(k) ?? "";
    // The Screener's links carry strings JSON-quoted ("Rust"); plain values work too.
    if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) {
      try {
        v = JSON.parse(v) as string;
      } catch {
        /* keep as typed */
      }
    }
    return String(v).slice(0, max);
  };
  const bool = (k: string) => ["true", "1"].includes(sp.get(k) ?? "");
  return {
    q: str("q", 80),
    sector: str("sector", 40),
    lang: str("lang", 40),
    sort: str("sort", 20) || "momentum",
    asc: bool("asc"),
    flagged: bool("flagged"),
    label: (SIGNAL_LABELS as readonly string[]).includes(str("label", 12))
      ? (str("label", 12) as SignalLabel)
      : ("" as const),
    adult: bool("adult"),
  };
}

/** The CSV link for a set of filters, with the same parameter names as the Screener. */
export function csvHref(f: ScreenerFilters): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.sector) sp.set("sector", f.sector);
  if (f.lang) sp.set("lang", f.lang);
  if (f.sort && f.sort !== "momentum") sp.set("sort", f.sort);
  if (f.asc) sp.set("asc", "true");
  if (f.flagged) sp.set("flagged", "true");
  if (f.adult) sp.set("adult", "true");
  if (f.label) sp.set("label", f.label);
  const qs = sp.toString();
  return `/api/public/screener.csv${qs ? `?${qs}` : ""}`;
}
