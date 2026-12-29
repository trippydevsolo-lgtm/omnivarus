// The English an author already wrote beside a description in another script, such as
// "分享有趣的开源项目。Share interesting open source projects." Pulled out as typed, never translated,
// so English readers get the author's own words and nothing a machine guessed.

// Letters of scripts that are not Latin: CJK, kana, Hangul, Cyrillic, Greek, Arabic, Hebrew,
// Devanagari, Thai and the like.
const OTHER_SCRIPT =
  "[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\p{Script=Cyrillic}\\p{Script=Greek}\\p{Script=Arabic}\\p{Script=Hebrew}\\p{Script=Devanagari}\\p{Script=Thai}]";
const TWO_OTHER = new RegExp(`${OTHER_SCRIPT}{2}`, "u");
const OTHER_RUN = new RegExp(`${OTHER_SCRIPT}+`, "gu");
// CJK punctuation and full-width forms split sentences as well.
const CJK_PUNCT = /[\u3000-\u303f\uff00-\uffef]+/gu;

// Small words that sentences have and lists of product names don't.
const FUNCTION_WORDS = new Set(
  "a an and are as at be by can for from how in into is it its of on or that the this to with without you your".split(
    " ",
  ),
);

export const MIN_WORDS = 4;

function isSentence(part: string): boolean {
  const words = part.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  if (words.length < MIN_WORDS) return false;
  return words.some((w) => FUNCTION_WORDS.has(w.toLowerCase()));
}

/**
 * The author's own English in a description that mixes it with another script, or null.
 * Null when the description has no other script (it is already all Latin), or when the Latin
 * parts are only names, versions or a list (no English sentence).
 */
export function authorEnglish(description: string | null | undefined): string | null {
  const text = (description ?? "").trim();
  // Two letters in a row at least, so a lone π or an Arabic comma in English text doesn't count.
  if (!text || !TWO_OTHER.test(text)) return null;
  const parts = text
    .replace(OTHER_RUN, "\n")
    .replace(CJK_PUNCT, "\n")
    .split("\n")
    .map((p) =>
      p
        .replace(/^[\s|/·•:;,.!?()[\]{}<>"'—–-]+/u, "")
        .replace(/[\s|/·•:;,(<[{"'—–-]+$/u, "")
        .trim(),
    )
    .filter(isSentence);
  if (parts.length === 0) return null;
  return parts.join(" ").replace(/\s+/g, " ");
}
