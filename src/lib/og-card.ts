// Share-image layouts (1200×630 link previews). Pure SVG strings, so they test without the
// renderer; og-image.server.ts turns them into PNG. Only measured numbers are printed: a repo
// without growth evidence says "Warming up", never an estimate.
import { rateText } from "@/lib/early";

export const OG_W = 1200;
export const OG_H = 630;

const GREEN = "#3df58a";
const INK = "#000000";
const MUTED = "#8a8f98";
// v3 look (29 Dec 2026): neutral near-black tiles and grid, so green only marks what matters
// (the wordmark, a Call stamp, the lead figure) instead of tinting every box.
const LINE = "#151515";
const TILE_TOP = "#0e0e0e";
const TILE_BOTTOM = "#060606";

/** A filled tile with the site's cut top-right corner and a faint top highlight. */
function tile(w: number, h: number, notch = 12) {
  return `<path d="M0 0H${w - notch}L${w} ${notch}V${h}H0Z" fill="url(#tile)"/>
  <path d="M0 0.5H${w - notch}" stroke="#ffffff" stroke-opacity="0.07"/>`;
}

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/** Keeps only characters the bundled font subsets can draw; anything else becomes a space. */
export function drawable(s: string): string {
  return s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x20-\x7e·—–…≈−↑→]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Rough advance width in em for a font, enough to wrap and shrink without measuring glyphs. */
const EM = { display: 0.86, body: 0.53, mono: 0.6, stat: 0.6 } as const;
const width = (s: string, size: number, font: keyof typeof EM) => s.length * size * EM[font];

/** Largest size (down to `min`) at which `s` fits on one line; cut with an ellipsis below that. */
export function fitLine(s: string, max: number, maxW: number, min: number, font: keyof typeof EM) {
  let size = max;
  while (size > min && width(s, size, font) > maxW) size -= 2;
  let text = s;
  while (text.length > 1 && width(text, size, font) > maxW) text = text.slice(0, -2) + "…";
  return { text, size };
}

/** Word-wraps into at most `lines` lines, the last one cut with an ellipsis when needed. */
export function wrap(s: string, size: number, maxW: number, lines: number, font: keyof typeof EM) {
  const perLine = Math.max(8, Math.floor(maxW / (size * EM[font])));
  const out: string[] = [];
  let cur = "";
  for (const word of s.split(" ")) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length <= perLine) cur = next;
    else {
      if (cur) out.push(cur);
      cur = word.length > perLine ? word.slice(0, perLine - 1) + "…" : word;
    }
    if (out.length === lines) break;
  }
  if (out.length < lines && cur) out.push(cur);
  const used = out.join(" ").length;
  if (out.length === lines && used < s.length) {
    const last = out[lines - 1] ?? "";
    out[lines - 1] =
      (last.length >= perLine - 1 ? last.slice(0, perLine - 2) : last).trimEnd() + "…";
  }
  return out;
}

/** A Call stamp: the dated proof that makes a preview worth sharing. Green, never magenta. */
export type CallStamp = {
  n: number;
  /** "21 Dec 2026" */
  calledAt: string;
  starsAtCall: string;
  /** Star growth since the call, "+4.4%", when it can be measured. */
  sinceCall?: string | null;
  /** "Hit", "Miss" or "Due 28 Dec": graded on stars only, never on today's score. */
  result7: string;
};

function stampSvg(c: CallStamp) {
  const text = `CALLED #${c.n} · ${drawable(c.calledAt).toUpperCase()}`;
  const w = Math.round(width(text, 20, "mono")) + 40;
  return `<g transform="translate(${OG_W - 64 - w} 58)">
  <path d="M1 1H${w - 11}L${w - 1} 11V45H1Z" fill="${TILE_TOP}" stroke="${GREEN}" stroke-width="2"/>
  <text x="${w / 2}" y="30" text-anchor="middle" font-family="JetBrains Mono Medium" font-size="20" fill="${GREEN}" letter-spacing="1">${esc(text)}</text>
</g>`;
}

function frame(inner: string, label: string | CallStamp) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}" viewBox="0 0 ${OG_W} ${OG_H}">
<defs><linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TILE_TOP}"/><stop offset="1" stop-color="${TILE_BOTTOM}"/></linearGradient></defs>
<rect width="${OG_W}" height="${OG_H}" fill="${INK}"/>
<g stroke="${LINE}" stroke-width="1">${Array.from({ length: 11 }, (_, i) => `<line x1="${i * 120}" y1="0" x2="${i * 120}" y2="${OG_H}"/>`).join("")}${Array.from({ length: 6 }, (_, i) => `<line x1="0" y1="${i * 126}" x2="${OG_W}" y2="${i * 126}"/>`).join("")}</g>
<rect x="0" y="0" width="${OG_W}" height="3" fill="${GREEN}"/>
<g transform="translate(64 64)">
  <rect width="36" height="36" rx="7" fill="#000000"/>
  <circle cx="18" cy="18" r="6.75" fill="${GREEN}" opacity="0.85"/>
  <circle cx="18" cy="18" r="10.7" fill="none" stroke="#c9ced6" stroke-width="3.9"/>
  <ellipse cx="18" cy="18" rx="16.3" ry="4.5" transform="rotate(-28 18 18)" fill="none" stroke="${GREEN}" stroke-width="1.8"/>
  <text x="50" y="29" font-family="Unbounded ExtraBold" font-size="28" fill="#ffffff">OMNI<tspan fill="${GREEN}">VARUS</tspan></text>
</g>
${typeof label === "string" ? `<text x="${OG_W - 64}" y="92" text-anchor="end" font-family="JetBrains Mono Medium" font-size="20" fill="${MUTED}" letter-spacing="2">${esc(label)}</text>` : stampSvg(label)}
${inner}
<text x="64" y="${OG_H - 48}" font-family="JetBrains Mono Medium" font-size="22" fill="${MUTED}">omnivarus.dev · measured every hour</text>
</svg>`;
}

function stat(x: number, y: number, label: string, value: string, accent = false) {
  const fit = fitLine(value, 42, 206, 28, "stat");
  return `<g transform="translate(${x} ${y})">
  ${tile(250, 112)}
  <text x="22" y="38" font-family="JetBrains Mono Medium" font-size="17" fill="${MUTED}" letter-spacing="2">${esc(label.toUpperCase())}</text>
  <text x="22" y="88" font-family="Space Grotesk" font-weight="700" font-size="${fit.size}" fill="${accent ? GREEN : "#ffffff"}">${esc(fit.text)}</text>
</g>`;
}

export type RepoCard = {
  fullName: string;
  description: string | null;
  stats: [label: string, value: string][];
  /** The repo's latest Call, when it has one. */
  call?: CallStamp | null;
};

export function repoCardSvg(r: RepoCard): string {
  const [owner = "", name] = drawable(r.fullName).split("/");
  const title = fitLine((name ?? owner).toUpperCase(), 72, OG_W - 128, 40, "display");
  // A called repo trades its second description line for the receipt line.
  const desc = r.description
    ? wrap(drawable(r.description), 30, OG_W - 128, r.call ? 1 : 2, "body")
    : [];
  const top = 176;
  const titleY = top + 30 + title.size;
  const descY = titleY + 54;
  const stats = r.stats
    .slice(0, 4)
    .map(([l, v], i) => stat(64 + i * 272, 420, l, drawable(v), i === 0))
    .join("");
  const inner = `
<text x="64" y="${top}" font-family="JetBrains Mono Medium" font-size="26" fill="${MUTED}">${esc(owner)} /</text>
<text x="64" y="${titleY}" font-family="Unbounded ExtraBold" font-size="${title.size}" fill="#ffffff">${esc(title.text)}</text>
${desc.map((l, i) => `<text x="64" y="${descY + i * 40}" font-family="Space Grotesk Medium" font-size="30" fill="#c9ccd1">${esc(l)}</text>`).join("")}
${
  r.call
    ? `<text x="64" y="${descY + desc.length * 40 + (desc.length ? 4 : 0)}" font-family="JetBrains Mono Medium" font-size="24" fill="${GREEN}">${esc(`Called at ${drawable(r.call.starsAtCall)} stars${r.call.sinceCall ? ` · ${drawable(r.call.sinceCall)} since` : ""} · 7-day grade: ${drawable(r.call.result7)}`)}</text>`
    : ""
}
${stats}`;
  return frame(inner, r.call ?? "DOSSIER");
}

export type HomeCard = { repos: number; sectors: number; calls: number };

/** The home page's link preview: the headline, what the site measures and three live counts. */
export function homeCardSvg(c: HomeCard): string {
  const n = (v: number) => v.toLocaleString("en-US");
  const inner = `
<text x="64" y="206" font-family="Unbounded ExtraBold" font-size="56" fill="#ffffff">SEE THE NEXT BREAKOUT</text>
<text x="64" y="272" font-family="Unbounded ExtraBold" font-size="56" fill="${GREEN}">REPO BEFORE EVERYONE</text>
<text x="64" y="338" font-family="Unbounded ExtraBold" font-size="56" fill="${GREEN}">ELSE.</text>
<text x="340" y="336" font-family="Space Grotesk Medium" font-size="28" fill="#c9ccd1">Rising GitHub repos, ranked by measured growth.</text>
${stat(64, 420, "Repos tracked", n(c.repos), true)}
${stat(336, 420, "Sectors", n(c.sectors))}
${stat(608, 420, "Readings", "Hourly")}
${stat(880, 420, "Calls logged", n(c.calls))}`;
  return frame(inner, "FREE · NO ACCOUNT");
}

export type CallsCard = {
  calls: number;
  checked7: number;
  hits7: number;
  checked30: number;
  hits30: number;
};

const rate = (hits: number, checked: number) => rateText(hits, checked) ?? "Pending";

export function callsCardSvg(c: CallsCard): string {
  const inner = `
<text x="64" y="232" font-family="Unbounded ExtraBold" font-size="84" fill="#ffffff">CALLED IT<tspan fill="${GREEN}">.</tspan></text>
<text x="64" y="300" font-family="Space Grotesk Medium" font-size="32" fill="#c9ccd1">Dated calls on rising repos, graded 7 and 30 days later.</text>
<text x="64" y="344" font-family="Space Grotesk Medium" font-size="32" fill="#c9ccd1">Hits and misses both.</text>
${stat(64, 420, "Calls logged", String(c.calls), true)}
${stat(336, 420, "7-day hit rate", rate(c.hits7, c.checked7))}
${stat(608, 420, "30-day hit rate", rate(c.hits30, c.checked30))}
${stat(880, 420, "Graded so far", String(c.checked7))}`;
  return frame(inner, "TRACK RECORD");
}

export type CallCard = {
  n: number;
  fullName: string;
  calledAt: string;
  score: number;
  starsAtCall: string;
  starsNow: string | null;
  result7: string;
};

/** One Call's link preview: which repo, when, the score at the call and how it's graded. */
export function callCardSvg(c: CallCard): string {
  const [owner = "", name] = drawable(c.fullName).split("/");
  const title = fitLine((name ?? owner).toUpperCase(), 68, OG_W - 128, 36, "display");
  const top = 176;
  const titleY = top + 26 + title.size;
  const inner = `
<text x="64" y="${top}" font-family="JetBrains Mono Medium" font-size="26" fill="${MUTED}">${esc(owner)} /</text>
<text x="64" y="${titleY}" font-family="Unbounded ExtraBold" font-size="${title.size}" fill="#ffffff">${esc(title.text)}</text>
<text x="64" y="${titleY + 56}" font-family="Space Grotesk Medium" font-size="30" fill="#c9ccd1">Called ${esc(drawable(c.calledAt))}. Graded 7 and 30 days later, hit or miss.</text>
${stat(64, 420, "Signal at call", String(c.score), true)}
${stat(336, 420, "Stars at call", drawable(c.starsAtCall))}
${stat(608, 420, "Stars now", c.starsNow ? drawable(c.starsNow) : "—")}
${stat(880, 420, "7-day result", drawable(c.result7))}`;
  return frame(inner, `CALL #${c.n}`);
}

export type CompareCard = {
  /** Two to four tracked repos, in the order of the comparison. */
  repos: { fullName: string; stars: string; growth7: string }[];
};

/** A comparison's link preview: the names side by side, with stars and measured 7-day growth. */
export function compareCardSvg(c: CompareCard): string {
  const repos = c.repos.slice(0, 4);
  // Short names like "core" say little alone, so they keep their owner in the title.
  const names = repos.map((r) => {
    const full = drawable(r.fullName);
    const name = full.split("/")[1] ?? full;
    return name.length <= 4 ? full : name;
  });
  const title = fitLine(names.join(" vs ").toUpperCase(), 64, OG_W - 128, 30, "display");
  const w =
    repos.length > 0 ? Math.floor((OG_W - 128 - (repos.length - 1) * 22) / repos.length) : 0;
  const cols = repos
    .map((r, i) => {
      const [owner = ""] = drawable(r.fullName).split("/");
      const x = 64 + i * (w + 22);
      const name = fitLine(drawable(r.fullName).split("/")[1] ?? "", 30, w - 44, 18, "body");
      const who = fitLine(`${owner} /`, 18, w - 44, 14, "body");
      return `<g transform="translate(${x} 330)">
  ${tile(w, 200)}
  <text x="22" y="40" font-family="JetBrains Mono Medium" font-size="${who.size}" fill="${MUTED}">${esc(who.text)}</text>
  <text x="22" y="78" font-family="Space Grotesk" font-weight="700" font-size="${name.size}" fill="#ffffff">${esc(name.text)}</text>
  <text x="22" y="128" font-family="JetBrains Mono Medium" font-size="17" fill="${MUTED}" letter-spacing="2">STARS · 7-DAY</text>
  <text x="22" y="170" font-family="Space Grotesk" font-weight="700" font-size="28" fill="#ffffff">${esc(drawable(r.stars))} <tspan fill="${MUTED}" font-size="22">· ${esc(drawable(r.growth7))}</tspan></text>
</g>`;
    })
    .join("");
  const inner = `
<text x="64" y="${176 + title.size}" font-family="Unbounded ExtraBold" font-size="${title.size}" fill="#ffffff">${esc(title.text)}</text>
<text x="64" y="${176 + title.size + 56}" font-family="Space Grotesk Medium" font-size="30" fill="#c9ccd1">Side by side: growth, safety, maintainers, licence, setup.</text>
${cols}`;
  return frame(inner, "HEAD-TO-HEAD");
}

/** A list line on a card: a name on the left and its measured figure on the right. */
function listRow(y: number, rank: number, name: string, figure: string) {
  const fig = drawable(figure);
  const figW = Math.round(width(fig, 30, "stat")) + 8;
  const label = fitLine(drawable(name), 30, OG_W - 128 - 60 - figW - 24, 20, "body");
  return `<g transform="translate(64 ${y})">
  <text x="0" y="0" font-family="JetBrains Mono Medium" font-size="24" fill="${MUTED}">${rank}</text>
  <text x="52" y="0" font-family="Space Grotesk" font-weight="700" font-size="${label.size}" fill="#ffffff">${esc(label.text)}</text>
  <text x="${OG_W - 128}" y="0" text-anchor="end" font-family="Space Grotesk" font-weight="700" font-size="30" fill="${GREEN}">${esc(fig)}</text>
</g>`;
}

export type BuilderCard = {
  login: string;
  /** Listed repos (flagged and adult repos are never counted). */
  repos: number;
  stars: string;
  /** The builder's busiest repo by measured momentum, or null when none is measured yet. */
  topRepo: string | null;
  /** Stars gained in 7 days across measured repos, or null when none has a 7-day reading. */
  gained7: string | null;
};

/** A Builder profile's link preview: who, how many tracked repos and their measured numbers. */
export function builderCardSvg(c: BuilderCard): string {
  const title = fitLine(drawable(c.login).toUpperCase(), 72, OG_W - 128, 36, "display");
  const titleY = 176 + title.size;
  const inner = `
<text x="64" y="${titleY}" font-family="Unbounded ExtraBold" font-size="${title.size}" fill="#ffffff">${esc(title.text)}</text>
<text x="64" y="${titleY + 56}" font-family="Space Grotesk Medium" font-size="30" fill="#c9ccd1">${esc(c.repos === 0 ? "No listed repositories on the radar yet." : `${c.repos} ${c.repos === 1 ? "repository" : "repositories"} on the radar, measured every hour.`)}</text>
${stat(64, 420, "Repos tracked", String(c.repos), true)}
${stat(336, 420, "Total stars", drawable(c.stars))}
${stat(608, 420, "Stars in 7 days", c.gained7 ? drawable(c.gained7) : "Warming up")}
${stat(880, 420, "Top repo", c.topRepo ? drawable(c.topRepo) : "Warming up")}`;
  return frame(inner, "BUILDER");
}

export type SectorCard = {
  sector: string;
  count: number;
  /** Median momentum, one decimal, or null when no repo in it is measured yet. */
  median: string | null;
  /** "12 of 30": repos up in 24 hours out of those with a measured 24-hour reading. */
  rising: string | null;
  loudest: string | null;
};

/** A sector page's link preview: the sector's typical repo, not just its loudest one. */
export function sectorCardSvg(c: SectorCard): string {
  const title = fitLine(drawable(c.sector).toUpperCase(), 72, OG_W - 128, 36, "display");
  const titleY = 176 + title.size;
  const inner = `
<text x="64" y="${titleY}" font-family="Unbounded ExtraBold" font-size="${title.size}" fill="#ffffff">${esc(title.text)}</text>
<text x="64" y="${titleY + 56}" font-family="Space Grotesk Medium" font-size="30" fill="#c9ccd1">What is accelerating in this sector, from hourly readings.</text>
${stat(64, 420, "Repos tracked", String(c.count), true)}
${stat(336, 420, "Median momentum", c.median ?? "Warming up")}
${stat(608, 420, "Up in 24h", c.rising ? drawable(c.rising) : "Warming up")}
${stat(880, 420, "Loudest", c.loudest ? drawable(c.loudest) : "Warming up")}`;
  return frame(inner, "SECTOR");
}

export type SectorsCard = {
  sectors: number;
  repos: number;
  /** Up to three sectors, hottest first, each with its median momentum. */
  top: { sector: string; median: string }[];
};

/** The Sectors page's link preview: how many sectors and which three run hottest right now. */
export function sectorsCardSvg(c: SectorsCard): string {
  const rows = c.top
    .slice(0, 3)
    .map((t, i) => listRow(360 + i * 60, i + 1, t.sector, `${t.median} median`))
    .join("");
  const inner = `
<text x="64" y="232" font-family="Unbounded ExtraBold" font-size="64" fill="#ffffff">SECTORS<tspan fill="${GREEN}">.</tspan></text>
<text x="64" y="284" font-family="Space Grotesk Medium" font-size="28" fill="#c9ccd1">${esc(`${c.repos.toLocaleString("en-US")} repos in ${c.sectors} sectors, ranked by their typical repo.`)}</text>
${rows || `<text x="64" y="360" font-family="Space Grotesk Medium" font-size="30" fill="${MUTED}">Warming up</text>`}`;
  return frame(inner, "WHERE IT MOVES");
}

export type MoversCard = {
  /** Up to four repos, most stars gained first, each with its measured 7-day gain ("+1.2k"). */
  top: { fullName: string; gained: string }[];
};

/** The Weekly movers preview: the repos that gained the most stars in a measured 7 days. */
export function moversCardSvg(c: MoversCard): string {
  const rows = c.top
    .slice(0, 4)
    .map((t, i) => listRow(352 + i * 50, i + 1, t.fullName, t.gained))
    .join("");
  const inner = `
<text x="64" y="232" font-family="Unbounded ExtraBold" font-size="64" fill="#ffffff">WEEKLY MOVERS<tspan fill="${GREEN}">.</tspan></text>
<text x="64" y="284" font-family="Space Grotesk Medium" font-size="28" fill="#c9ccd1">Most stars gained in a measured 7 days.</text>
${rows || `<text x="64" y="360" font-family="Space Grotesk Medium" font-size="30" fill="${MUTED}">Warming up</text>`}`;
  return frame(inner, "THIS WEEK");
}
