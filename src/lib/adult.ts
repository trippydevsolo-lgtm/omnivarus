// Adult-content filter: rule-based wording and topic checks, like the malware guard. It never reads code.
// Lists hide these repos by default; the screener has a toggle to show them. This is a filter, not a safety rating.

const TERMS = [
  "porn\\w*",
  "hentai",
  "e-?hentai",
  "exhentai",
  "nsfw",
  "nudity",
  "nude",
  "xxx",
  "rule ?34\\w*",
  "onlyfans",
  "xvideos",
  "xhamster",
  "xnxx",
  "erotic\\w*",
  "futa(nari)?",
  "deepnude",
  "undress[- ]?ai",
  "sex[- ]?toys?",
  "doujin(shi)?",
  "hanime",
  "ecchi",
  "lewd",
  "waifu[- ]generator",
  "spicy[- ](ai|clips?|videos?|photos?|chat)",
];
// A term followed by one of these is about blocking or detecting adult content, which stays listed.
const NOT_AFTER =
  "(?![- ]?(filter|block|blocker|blocking|detect|detection|detector|classifier|classification|moderation))";
// "for adults" also in French and Spanish, "hot AI photos/videos" style promo wording, age gates
// written as a promise ("18+ only", "for 18+", "18+. Try it") rather than a version
// ("Node 18+"), and dchai.in, the link every repo of the 19 Dec 2026 promo network points to.
const PHRASES =
  "(for|pour|para)[- ]adult(e|o)?s|adult[- ](content|videos?|ai|api|sites?)|adults?[- ]only|hot[- ](ai[- ])?(photos?|pics|images?|videos?)|uncensored[- ](for[- ])?(18|adults?)";
// Age gates and the promo link sit outside the word-boundary group: they start or end on + or ( ).
const AGE =
  "18 ?\\+ ?only|(^|[^a-z])for 18 ?\\+|18 ?\\+\\. ?(try it|start free|join free)|dchai\\.in";

/** Postgres regex (\m and \M are word starts and ends). */
export const ADULT_RE = `(\\m(${TERMS.join("|")})\\M${NOT_AFTER}|\\m(${PHRASES})\\M|${AGE}|成人)`;
/** A description with any of these words is about blocking or detecting adult content and is not filtered. */
export const ADULT_DEFENSIVE =
  "(block|filter|hosts|parental|safe ?search|moderation|detect|classif)";
/** Exact GitHub topics that mark a repo as adult content. */
export const ADULT_TAGS = [
  "hentai",
  "e-hentai",
  "exhentai",
  "nsfw",
  "porn",
  "nudity",
  "rule34",
  "hentai-downloader",
  "adult-content",
  "adult-video",
  "adult-ai",
  "adult-api",
  "onlyfans",
  "xxx",
  "uncensored-ai-image-video-generator",
  "hentai2read",
  "ai-futa-generator",
  "ai-futanari-generator",
  "ai-generated-futa",
  "sextoys",
  "undres",
  "undress-ai",
  "desnude-ia",
  "wan-nsfw",
  "nsfw-ai",
  "ai-gf",
  "ai-waifu",
  "aigirl",
  "ai-girfriend-call",
  "virtual-girlfriend",
  "doujin",
  "doujinshi",
  "hanime",
  "e-hentai-viewer",
  "ecchi",
  "lewd",
  "unrestricted-ai",
  "uncensored-llm-2026",
  "ai-nsfw",
  "nsfw-generator",
  "porn-generator",
  "hentai-generator",
  "ai-hentai",
];

/** PostgREST filters for a repos query; chain each onto the query. */
export const ADULT_FILTER = {
  name: ADULT_RE,
  // Quoted values in an or() string read backslashes as escapes, so they are doubled.
  description: `description.is.null,description.not.imatch."${ADULT_RE.replace(/\\/g, "\\\\")}",description.imatch."${ADULT_DEFENSIVE}"`,
  topics: `{${ADULT_TAGS.join(",")}}`,
} as const;

const JS_RE = new RegExp(
  `(\\b(${TERMS.join("|")})\\b${NOT_AFTER}|\\b(${PHRASES})\\b|${AGE}|成人)`,
  "i",
);
const JS_DEFENSIVE = new RegExp(ADULT_DEFENSIVE, "i");

/** The same rules as the database filter, for tests and labels. */
export function isAdult(repo: {
  full_name: string;
  description: string | null;
  topics: string[] | null;
}): boolean {
  if (JS_RE.test(repo.full_name)) return true;
  const d = repo.description ?? "";
  if (JS_RE.test(d) && !JS_DEFENSIVE.test(d)) return true;
  return (repo.topics ?? []).some((t) => ADULT_TAGS.includes(t.toLowerCase()));
}
