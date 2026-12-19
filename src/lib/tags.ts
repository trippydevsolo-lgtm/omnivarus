/** Normalise a tag for comparison: case, spaces, hyphens and a leading # don't matter. */
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/^#/, "")
    .replace(/[\s_-]+/g, "");

/**
 * The dossier's tag row shows the sector, then the language, then up to `max` topics.
 * Drop anything that repeats an earlier tag, so a Rust repo in the Rust sector shows
 * "Rust" once instead of "Rust Rust #rust".
 */
export function dedupeTags(
  sector: string | null | undefined,
  language: string | null | undefined,
  topics: readonly string[],
  max = 6,
): { language: string | null; topics: string[] } {
  const seen = new Set<string>();
  if (sector) seen.add(norm(sector));
  let lang: string | null = null;
  if (language && !seen.has(norm(language))) {
    lang = language;
    seen.add(norm(language));
  } else if (language) {
    seen.add(norm(language));
  }
  const out: string[] = [];
  for (const t of topics) {
    const k = norm(t);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
    if (out.length >= max) break;
  }
  return { language: lang, topics: out };
}
