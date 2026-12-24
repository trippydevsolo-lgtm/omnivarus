// Changelog search, topics, sort and paging. Pure, so it is tested. Topics come from words in each
// entry, so a new entry needs no extra field; an entry can sit under more than one topic.
import { z } from "zod";

import { msg } from "@/i18n/messages";
import type { ChangeEntry } from "./changelog";

export const CHANGELOG_TOPICS = [
  "calls",
  "discovery",
  "safety",
  "tools",
  "builders",
  "community",
  "speed",
  "languages",
  "privacy",
  "other",
] as const;
export type ChangelogTopic = (typeof CHANGELOG_TOPICS)[number];

export const TOPIC_LABELS: Record<ChangelogTopic, string> = {
  calls: msg("Calls"),
  discovery: msg("Discovery & sectors"),
  safety: msg("Safety"),
  tools: msg("Tools"),
  builders: msg("Builders"),
  community: msg("Community"),
  speed: msg("Speed & site"),
  languages: msg("Languages"),
  privacy: msg("Account & privacy"),
  other: msg("Other"),
};

const RULES: [Exclude<ChangelogTopic, "other">, RegExp][] = [
  ["calls", /\bcalls?\b|called|early signal|receipt|hit rate|grade|call board/],
  [
    "discovery",
    /screener|movers|breakout|sweep|sector|momentum|trending|featured|radar|velocity|star growth/,
  ],
  [
    "safety",
    /safety|security|malware|lure|scorecard|secret|vulnerab|dependenc|supply.chain|flagged|adult|18\+|takedown|dmca|star check|fake stars|osv|post-quantum/,
  ],
  ["tools", /compare|watchlist|badge|widget|embed|csv|download|scanner|q-day|share/],
  ["builders", /builder|author|graph|profile|maintainer/],
  ["community", /discord|community|vote|room|roadmap|report|appeal|contact|trustpilot|discussion/],
  [
    "speed",
    /speed|faster|cache|slow|\/status|status page|uptime|navigation|menu|lighthouse|best practices|layout|phone|tablet|loads?\b/,
  ],
  ["languages", /translat|language|locale|afrikaans|french|spanish|german/],
  ["privacy", /sign.in|signed.in|account|privacy|cookie|legal|terms|export your|gdpr|email/],
];

export function topicsOf(e: ChangeEntry): ChangelogTopic[] {
  const text = `${e.title} ${e.body}`.toLowerCase();
  const found = RULES.filter(([, re]) => re.test(text)).map(([t]) => t);
  return found.length > 0 ? found : ["other"];
}

export type ChangelogSort = "newest" | "oldest" | "busiest";
export const CHANGELOG_SORTS = ["newest", "oldest", "busiest"] as const;

/** Date presets for the "When" box: a rolling window, a calendar month (YYYY-MM) or own dates. */
export type ChangelogWhen = "7d" | "30d" | "range" | `${number}-${number}`;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const lastOfMonth = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10);
};

/**
 * The first and last day (inclusive, YYYY-MM-DD, UTC) a "When" choice covers, or undefined for
 * any time. Rolling windows end today; own dates may leave either end open and are swapped when
 * given back to front.
 */
export function dateWindow(
  when: string | undefined,
  from: string | undefined,
  to: string | undefined,
  today: string,
): { start?: string | undefined; end?: string | undefined } | undefined {
  if (when === "7d") return { start: addDays(today, -6), end: today };
  if (when === "30d") return { start: addDays(today, -29), end: today };
  if (when && MONTH_RE.test(when)) return { start: `${when}-01`, end: lastOfMonth(when) };
  if (when === "range") {
    let a = from && DAY_RE.test(from) ? from : undefined;
    let b = to && DAY_RE.test(to) ? to : undefined;
    if (a && b && a > b) [a, b] = [b, a];
    return a || b ? { start: a, end: b } : undefined;
  }
  return undefined;
}

/** Months that hold entries, newest first, with how many entries each holds. */
export function monthsOf(entries: ChangeEntry[]): { month: string; count: number }[] {
  const by = new Map<string, number>();
  for (const e of entries) by.set(e.date.slice(0, 7), (by.get(e.date.slice(0, 7)) ?? 0) + 1);
  return [...by]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, count]) => ({ month, count }));
}

/** Today in UTC, the calendar the changelog dates are written in. */
export const utcToday = (now = new Date()) => now.toISOString().slice(0, 10);
export const CHANGELOG_PAGE_SIZE = 20;

export type ChangelogQuery = {
  q?: string | undefined;
  topic?: ChangelogTopic | undefined;
  sort?: ChangelogSort | undefined;
  /** Only entries on or after / on or before these days (YYYY-MM-DD). */
  start?: string | undefined;
  end?: string | undefined;
  /** Text an entry is searched by; defaults to its English title and body. */
  text?: (e: ChangeEntry) => string;
};

/**
 * Entries matching the search, topic and dates, newest or oldest first, or busiest days first
 * (days with the most changes, newer first on a tie); one day keeps its written order.
 */
export function filterChanges(entries: ChangeEntry[], query: ChangelogQuery): ChangeEntry[] {
  const words = (query.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const text = query.text ?? ((e: ChangeEntry) => `${e.title} ${e.body}`);
  const dir = query.sort === "oldest" ? 1 : -1;
  const kept = entries
    .map((e, i) => ({ e, i }))
    .filter(
      ({ e }) => (!query.start || e.date >= query.start) && (!query.end || e.date <= query.end),
    )
    .filter(({ e }) => !query.topic || topicsOf(e).includes(query.topic))
    .filter(({ e }) => {
      if (words.length === 0) return true;
      const hay = text(e).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  if (query.sort === "busiest") {
    const perDay = new Map<string, number>();
    for (const { e } of kept) perDay.set(e.date, (perDay.get(e.date) ?? 0) + 1);
    return kept
      .sort(
        (x, y) =>
          perDay.get(y.e.date)! - perDay.get(x.e.date)! ||
          y.e.date.localeCompare(x.e.date) ||
          x.i - y.i,
      )
      .map((x) => x.e);
  }
  return kept.sort((x, y) => dir * x.e.date.localeCompare(y.e.date) || x.i - y.i).map((x) => x.e);
}

/** How many entries each topic holds, for the filter chips. */
export function topicCounts(entries: ChangeEntry[]): Record<ChangelogTopic, number> {
  const out = Object.fromEntries(CHANGELOG_TOPICS.map((t) => [t, 0])) as Record<
    ChangelogTopic,
    number
  >;
  for (const e of entries) for (const t of topicsOf(e)) out[t] += 1;
  return out;
}

export type DayGroup = { date: string; entries: ChangeEntry[] };

/** Consecutive entries of the same day, in the order given. */
export function byDay(entries: ChangeEntry[]): DayGroup[] {
  const out: DayGroup[] = [];
  for (const e of entries) {
    const last = out[out.length - 1];
    if (last && last.date === e.date) last.entries.push(e);
    else out.push({ date: e.date, entries: [e] });
  }
  return out;
}

export function changelogPage<T>(rows: T[], page: number, size = CHANGELOG_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { page: p, pages, rows: rows.slice((p - 1) * size, p * size), from: (p - 1) * size };
}

/**
 * The Changelog pages' address bar: ?q=&topic=&sort=oldest&when=2026-12&from=&to=&page=2, bad
 * values dropped.
 */
export const changelogSearch = z.object({
  q: z.string().max(100).optional().catch(undefined),
  topic: z.enum(CHANGELOG_TOPICS).optional().catch(undefined),
  sort: z.enum(CHANGELOG_SORTS).optional().catch(undefined),
  when: z
    .string()
    .regex(/^(7d|30d|range|\d{4}-(0[1-9]|1[0-2]))$/)
    .optional()
    .catch(undefined),
  from: z.string().regex(DAY_RE).optional().catch(undefined),
  to: z.string().regex(DAY_RE).optional().catch(undefined),
  page: z.number().int().min(1).max(500).optional().catch(undefined),
});
