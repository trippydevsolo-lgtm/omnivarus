// Search across every Docs section. Pure, so it is tested: every word must appear somewhere in the
// section; title hits rank first; the snippet is cut around the first word found in the text.
export type SearchableSection = {
  id: string;
  title: string;
  body: string[];
  faq?: [string, string][];
};

export type DocsHit = { id: string; title: string; snippet: string; score: number };

const SNIPPET = 160;

export function searchDocs(
  sections: SearchableSection[],
  query: string,
  tr: (text: string) => string = (x) => x,
): DocsHit[] {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (words.length === 0) return [];
  const hits: DocsHit[] = [];
  sections.forEach((s, order) => {
    const title = tr(s.title);
    const parts = [...s.body, ...(s.faq ?? []).flat()].map(tr);
    const text = parts.join(" ");
    const hayTitle = `${title} ${s.title}`.toLowerCase();
    const hay = `${hayTitle} ${text.toLowerCase()} ${[...s.body, ...(s.faq ?? []).flat()].join(" ").toLowerCase()}`;
    if (!words.every((w) => hay.includes(w))) return;
    const titleHits = words.filter((w) => hayTitle.includes(w)).length;
    const low = text.toLowerCase();
    const at = Math.min(...words.map((w) => low.indexOf(w)).filter((i) => i >= 0), Infinity);
    let snippet: string;
    if (!Number.isFinite(at)) snippet = text.slice(0, SNIPPET);
    else {
      const start = Math.max(0, at - 50);
      snippet = `${start > 0 ? "…" : ""}${text.slice(start, start + SNIPPET).trim()}`;
    }
    if (snippet.length < text.length && !snippet.endsWith("…")) snippet += "…";
    const count = words.reduce((n, w) => n + low.split(w).length - 1, 0);
    hits.push({
      id: s.id,
      title,
      snippet,
      score: titleHits * 1000 + Math.min(count, 50) * 10 - order / 100,
    });
  });
  return hits.sort((a, b) => b.score - a.score);
}
