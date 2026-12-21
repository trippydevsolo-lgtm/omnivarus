// Share-image layouts (1200×630 link previews). Pure SVG strings, so they test without the
// renderer; og-image.server.ts turns them into PNG. Only measured numbers are printed: a repo
// without growth evidence says "Warming up", never an estimate.

export const OG_W = 1200;
export const OG_H = 630;

const GREEN = "#3df58a";
const INK = "#000000";
const MUTED = "#8a8f98";
const LINE = "#1f2a24";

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

function frame(inner: string, label: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}" viewBox="0 0 ${OG_W} ${OG_H}">
<rect width="${OG_W}" height="${OG_H}" fill="${INK}"/>
<g stroke="${LINE}" stroke-width="1">${Array.from({ length: 11 }, (_, i) => `<line x1="${i * 120}" y1="0" x2="${i * 120}" y2="${OG_H}"/>`).join("")}${Array.from({ length: 6 }, (_, i) => `<line x1="0" y1="${i * 126}" x2="${OG_W}" y2="${i * 126}"/>`).join("")}</g>
<rect x="0" y="0" width="${OG_W}" height="6" fill="${GREEN}"/>
<g transform="translate(64 64)">
  <rect width="36" height="36" rx="7" fill="#000000"/>
  <circle cx="18" cy="18" r="6.75" fill="${GREEN}" opacity="0.85"/>
  <circle cx="18" cy="18" r="10.7" fill="none" stroke="#c9ced6" stroke-width="3.9"/>
  <ellipse cx="18" cy="18" rx="16.3" ry="4.5" transform="rotate(-28 18 18)" fill="none" stroke="${GREEN}" stroke-width="1.8"/>
  <text x="50" y="29" font-family="Unbounded ExtraBold" font-size="28" fill="#ffffff">OMNI<tspan fill="${GREEN}">VARUS</tspan></text>
</g>
<text x="${OG_W - 64}" y="92" text-anchor="end" font-family="JetBrains Mono Medium" font-size="20" fill="${MUTED}" letter-spacing="2">${esc(label)}</text>
${inner}
<text x="64" y="${OG_H - 48}" font-family="JetBrains Mono Medium" font-size="22" fill="${MUTED}">omnivarus.dev · measured every hour</text>
</svg>`;
}

function stat(x: number, y: number, label: string, value: string, accent = false) {
  const fit = fitLine(value, 42, 206, 28, "stat");
  return `<g transform="translate(${x} ${y})">
  <rect width="250" height="112" fill="#07110b" stroke="${LINE}"/>
  <text x="22" y="38" font-family="JetBrains Mono Medium" font-size="17" fill="${MUTED}" letter-spacing="2">${esc(label.toUpperCase())}</text>
  <text x="22" y="88" font-family="Space Grotesk" font-weight="700" font-size="${fit.size}" fill="${accent ? GREEN : "#ffffff"}">${esc(fit.text)}</text>
</g>`;
}

export type RepoCard = {
  fullName: string;
  description: string | null;
  stats: [label: string, value: string][];
};

export function repoCardSvg(r: RepoCard): string {
  const [owner = "", name] = drawable(r.fullName).split("/");
  const title = fitLine((name ?? owner).toUpperCase(), 72, OG_W - 128, 40, "display");
  const desc = r.description ? wrap(drawable(r.description), 30, OG_W - 128, 2, "body") : [];
  const top = 176;
  const titleY = top + 30 + title.size;
  const descY = titleY + 54;
  const stats = r.stats
    .slice(0, 4)
    .map(([l, v], i) => stat(64 + i * 272, 420, l, drawable(v), i === 0))
    .join("");
  const inner = `
<text x="64" y="${top}" font-family="JetBrains Mono Medium" font-size="26" fill="${GREEN}">${esc(owner)} /</text>
<text x="64" y="${titleY}" font-family="Unbounded ExtraBold" font-size="${title.size}" fill="#ffffff">${esc(title.text)}</text>
${desc.map((l, i) => `<text x="64" y="${descY + i * 40}" font-family="Space Grotesk Medium" font-size="30" fill="#c9ccd1">${esc(l)}</text>`).join("")}
${stats}`;
  return frame(inner, "DOSSIER");
}

export type CallsCard = {
  calls: number;
  checked7: number;
  hits7: number;
  checked30: number;
  hits30: number;
};

const rate = (hits: number, checked: number) =>
  checked > 0 ? `${Math.round((hits / checked) * 100)}%` : "Pending";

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
<text x="64" y="${top}" font-family="JetBrains Mono Medium" font-size="26" fill="${GREEN}">${esc(owner)} /</text>
<text x="64" y="${titleY}" font-family="Unbounded ExtraBold" font-size="${title.size}" fill="#ffffff">${esc(title.text)}</text>
<text x="64" y="${titleY + 56}" font-family="Space Grotesk Medium" font-size="30" fill="#c9ccd1">Called ${esc(drawable(c.calledAt))}. Graded 7 and 30 days later, hit or miss.</text>
${stat(64, 420, "Early Signal", String(c.score), true)}
${stat(336, 420, "Stars at call", drawable(c.starsAtCall))}
${stat(608, 420, "Stars now", c.starsNow ? drawable(c.starsNow) : "—")}
${stat(880, 420, "7-day result", drawable(c.result7))}`;
  return frame(inner, `CALL #${c.n}`);
}
