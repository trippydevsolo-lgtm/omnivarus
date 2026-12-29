/**
 * README badges, the SVG repo card and the embeddable widget. Pure functions only: every number
 * comes from stored readings that the routes load, and nothing here calls GitHub.
 */
import { msg } from "@/i18n/messages";
import { pqGrade } from "@/lib/pq";
import {
  classifySignal,
  featuredBreakout,
  formatCompact,
  formatVelocity,
  hasGrowthEvidence,
  fixed1,
} from "@/lib/signals";

export const BADGE_METRICS = ["momentum", "growth", "signal", "qday", "featured"] as const;
export type BadgeMetric = (typeof BADGE_METRICS)[number];

export const BADGE_LABELS: Record<BadgeMetric, string> = {
  momentum: msg("Momentum"),
  growth: msg("7-day star growth"),
  signal: msg("Signal"),
  qday: msg("Q-Day readiness"),
  featured: msg("Featured"),
};

export type EmbedRepo = {
  full_name: string;
  description: string | null;
  language: string | null;
  stars: number;
  momentum: number;
  v1h: number;
  v24h: number;
  v7d: number;
  v1h_measured: boolean;
  v24h_measured: boolean;
  v7d_measured: boolean;
  flagged: boolean;
  spark: number[];
  /** Stored Q-Day score; undefined when the repo was never scanned, null when no public-key crypto was found. */
  pq: number | null | undefined;
  /** The repo's latest Call, for the stamp. Absent or null when it was never called. */
  call?: { n: number; at: string } | null;
};

export const isMetric = (v: string | null): v is BadgeMetric =>
  v !== null && (BADGE_METRICS as readonly string[]).includes(v);

const SIGNAL_WORDS = {
  BREAKOUT: "breakout",
  CLIMBING: "climbing",
  COOLING: "cooling",
  STEADY: "steady",
} as const;

/** The right-hand text of a badge, and its colour. A repo with no evidence never shows a number. */
export function badgeValue(
  repo: EmbedRepo | null,
  metric: BadgeMetric,
): { text: string; tone: "good" | "warn" | "muted" } {
  if (!repo) return { text: "not tracked", tone: "muted" };
  if (repo.flagged) return { text: "hidden", tone: "muted" };
  switch (metric) {
    case "momentum":
      return hasGrowthEvidence(repo)
        ? {
            text: `momentum ${fixed1(repo.momentum)}`,
            tone: repo.momentum < 0 ? "warn" : "good",
          }
        : { text: "warming up", tone: "muted" };
    case "growth":
      return repo.v7d_measured
        ? {
            text: `${formatVelocity(repo.v7d, true)} stars 7d`,
            tone: repo.v7d < 0 ? "warn" : "good",
          }
        : { text: "warming up", tone: "muted" };
    case "signal": {
      if (!hasGrowthEvidence(repo)) return { text: "warming up", tone: "muted" };
      const s = classifySignal(repo);
      return {
        text: SIGNAL_WORDS[s],
        tone: s === "COOLING" ? "warn" : s === "STEADY" ? "muted" : "good",
      };
    }
    case "featured": {
      // Earned, never bought or granted: a Call on the public record, or a measured Breakout now.
      // A Call stays (it is dated and graded in public); Breakout drops when the growth does.
      if (repo.call) return { text: `called #${repo.call.n}`, tone: "good" };
      return featuredBreakout(repo) !== null
        ? { text: "breakout", tone: "good" }
        : { text: "tracked", tone: "muted" };
    }
    case "qday":
      if (repo.pq === undefined) return { text: "not scanned", tone: "muted" };
      if (repo.pq === null) return { text: "no public-key crypto", tone: "muted" };
      return {
        text: `${repo.pq}/100 ${pqGrade(repo.pq).toLowerCase()}`,
        tone: repo.pq >= 80 ? "good" : "warn",
      };
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const width = (s: string) => Math.round(s.length * 6.6) + 16;

/** Shields-sized badge, in the dark terminal look or the flat look that sits beside Shields.io badges. */
export function badgeSvg(
  value: { text: string; tone: "good" | "warn" | "muted" },
  flat: boolean,
  label = "Omnivarus",
): string {
  const left = width(label) - 4;
  const right = width(value.text);
  const fill = flat
    ? { good: "#4c1", warn: "#dfb317", muted: "#9f9f9f" }[value.tone]
    : { good: "#3df58a", warn: "#f5c33d", muted: "#8a8f98" }[value.tone];
  const aria = `aria-label="${esc(label)}: ${esc(value.text)}"`;
  const w = left + right;
  return flat
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" ${aria}><title>${esc(label)}: ${esc(value.text)}</title><clipPath id="r"><rect width="${w}" height="20" rx="3"/></clipPath><g clip-path="url(#r)"><rect width="${left}" height="20" fill="#555"/><rect x="${left}" width="${right}" height="20" fill="${fill}"/></g><g font-family="Verdana,Geneva,sans-serif" font-size="11" fill="#fff"><text x="8" y="14">${esc(label)}</text><text x="${left + 8}" y="14">${esc(value.text)}</text></g></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" ${aria}><title>${esc(label)}: ${esc(value.text)}</title><rect width="${left}" height="20" fill="#000000"/><rect x="${left}" width="${right}" height="20" fill="${fill}"/><g font-family="Verdana,Geneva,sans-serif" font-size="11"><text x="8" y="14" fill="${fill}">${esc(label)}</text><text x="${left + 8}" y="14" fill="#000000">${esc(value.text)}</text></g></svg>`;
}

/** Polyline points for a sparkline in a w×h box. Fewer than two readings draw nothing. */
export function sparkPoints(points: number[], w: number, h: number): string {
  if (points.length < 2) return "";
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  return points
    .map(
      (v, i) =>
        `${((i / (points.length - 1)) * w).toFixed(1)},${(h - ((v - min) / span) * h).toFixed(1)}`,
    )
    .join(" ");
}

export type Theme = "dark" | "light";
const THEMES = {
  // v3 look (29 Dec 2026): a filled tile with the site's cut top-right corner and no rounded
  // outline; green is kept for a Call stamp, the sparkline and focus, not the whole frame.
  dark: {
    bg: "#000000",
    top: "#0e0e0e",
    bottom: "#060606",
    fg: "#f4f4f5",
    muted: "#8a8f98",
    line: "#27272a",
    accent: "#3df58a",
  },
  light: {
    bg: "#ffffff",
    top: "#f6f6f7",
    bottom: "#efeff1",
    fg: "#111111",
    muted: "#5b616b",
    line: "#e4e4e7",
    accent: "#0f8a4a",
  },
};

/** The facts a card or widget shows, in order. Hidden or untracked repos get none. */
export function cardStats(repo: EmbedRepo | null): [string, string][] {
  if (!repo || repo.flagged) return [];
  const growth = hasGrowthEvidence(repo);
  return [
    ["Stars", formatCompact(repo.stars)],
    ["7-day growth", repo.v7d_measured ? formatVelocity(repo.v7d, true) : "Warming up"],
    ["Momentum", growth ? fixed1(repo.momentum) : "Warming up"],
    [
      "Q-Day",
      repo.pq === undefined ? "Not scanned" : repo.pq === null ? "No PK crypto" : `${repo.pq}/100`,
    ],
  ];
}

/** The shared signature line: "// OMNIVARUS", plus the Call stamp when the repo was called. */
export function signature(repo: EmbedRepo | null): string {
  const c = repo && !repo.flagged ? repo.call : null;
  return c ? `// OMNIVARUS · CALLED #${c.n} · ${c.at.toUpperCase()}` : "// OMNIVARUS";
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** A 480×140 repo card as SVG, for READMEs where an iframe can't run. */
export function repoCardEmbedSvg(fullName: string, repo: EmbedRepo | null, theme: Theme): string {
  const c = THEMES[theme];
  const stats = cardStats(repo);
  const desc =
    repo && !repo.flagged ? clip(repo.description ?? "", 66) : repo ? "" : "Not on the radar yet.";
  const spark = repo && !repo.flagged ? sparkPoints(repo.spark, 110, 30) : "";
  const cells = stats
    .map(
      ([k, v], i) =>
        `<text x="${16 + i * 116}" y="104" fill="${c.muted}" font-size="10" letter-spacing="1">${esc(k.toUpperCase())}</text><text x="${16 + i * 116}" y="124" fill="${c.fg}" font-size="14" font-weight="700">${esc(v)}</text>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="140" viewBox="0 0 480 140" role="img" aria-label="Omnivarus card for ${esc(fullName)}"><title>${esc(fullName)} on Omnivarus</title><defs><linearGradient id="ov-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.top}"/><stop offset="1" stop-color="${c.bottom}"/></linearGradient></defs><path d="M0 0H468L480 12V140H0Z" fill="url(#ov-t)"/><path d="M0 0.5H468" stroke="${theme === "dark" ? "#ffffff" : "#000000"}" stroke-opacity="0.07"/><g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"><text x="16" y="26" fill="${repo?.call && !repo.flagged ? c.accent : c.muted}" font-size="10" letter-spacing="1.5">${esc(signature(repo))}</text><text x="16" y="50" fill="${c.fg}" font-size="16" font-weight="700">${esc(clip(fullName, 40))}</text><text x="16" y="70" fill="${c.muted}" font-size="11">${esc(desc)}</text>${spark ? `<polyline transform="translate(354 14)" points="${spark}" fill="none" stroke="${c.accent}" stroke-width="1.5"/>` : ""}${cells}</g></svg>`;
}

/** The widget page an iframe loads: no script, no cookies, one link out to the dossier. */
export function widgetHtml(
  fullName: string,
  repo: EmbedRepo | null,
  theme: Theme,
  origin: string,
): string {
  const c = THEMES[theme];
  const stats = cardStats(repo);
  const [owner = "", name = ""] = fullName.split("/");
  const href = `${origin}/repo/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const desc =
    repo && !repo.flagged ? (repo.description ?? "") : repo ? "" : "Not on the radar yet.";
  const spark = repo && !repo.flagged ? sparkPoints(repo.spark, 120, 32) : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(fullName)} on Omnivarus</title><style>
*{box-sizing:border-box}html,body{margin:0;background:${c.bg};color:${c.fg};font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
a.card{display:block;padding:14px 16px;background:linear-gradient(180deg,${c.top},${c.bottom});box-shadow:inset 0 1px 0 ${theme === "dark" ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.05)"};clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);color:inherit;text-decoration:none;min-height:100vh}
a.card:hover .name,a.card:focus-visible .name{color:${c.accent}}a.card:focus-visible{outline:2px solid ${c.accent};outline-offset:-2px}
.top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.label{color:${repo?.call && !repo.flagged ? c.accent : c.muted};font-size:10px;letter-spacing:.15em}
.name{font-weight:700;font-size:15px;margin-top:4px;overflow-wrap:anywhere}.desc{color:${c.muted};margin-top:2px;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin:12px 0 0}dt{color:${c.muted};font-size:10px;letter-spacing:.1em;text-transform:uppercase}dd{margin:2px 0 0;font-weight:700;font-size:13px;white-space:nowrap}
.foot{color:${c.muted};font-size:10px;margin-top:10px}svg{flex:none}
@media (max-width:520px){a.card{padding:10px 12px}svg{display:none}dl{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:6px}dt{font-size:9px;letter-spacing:.04em}dd{font-size:12px;white-space:normal;overflow-wrap:anywhere}.foot{margin-top:4px}}
</style></head><body><a class="card" href="${esc(href)}" target="_blank" rel="noopener"><div class="top"><div><div class="label">${esc(signature(repo))}</div><div class="name">${esc(fullName)}</div>${desc ? `<div class="desc">${esc(desc)}</div>` : ""}</div>${spark ? `<svg width="120" height="32" aria-hidden="true"><polyline points="${spark}" fill="none" stroke="${c.accent}" stroke-width="1.5"/></svg>` : ""}</div>${stats.length ? `<dl>${stats.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}<div class="foot">From stored readings · Open the dossier ↗</div></a></body></html>`;
}

export const parseTheme = (v: string | null): Theme => (v === "light" ? "light" : "dark");
