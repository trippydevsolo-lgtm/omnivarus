// Translate control helpers: pure and tested. The browser does the work (language detection and
// on-device translation where it has them); Omnivarus's servers never see or store the text.
// The only fallback is a link to Google Translate, which the visitor must choose to open.

/** Longest text put in a Google Translate link; longer text is cut at a word. */
export const GOOGLE_MAX_CHARS = 1500;
/** A detected language below this confidence is treated as unknown. */
export const MIN_CONFIDENCE = 0.5;

/** Primary language subtag in lower case: "pt-BR" -> "pt". Empty string when not a language tag. */
export function baseLang(tag: string | null | undefined): string {
  const m = /^([a-z]{2,3})(?:[-_]|$)/i.exec((tag ?? "").trim());
  return m ? m[1]!.toLowerCase() : "";
}

/** The visitor's first usable browser language, or English. */
export function targetLanguage(langs: readonly string[] | undefined | null): string {
  for (const l of langs ?? []) {
    const b = baseLang(l);
    if (b) return b;
  }
  return "en";
}

/**
 * Live text follows the site language. English is the site's source language, so a repo
 * description written in another language is translated back to English while the site is English.
 */
export function translateTarget(locale: string): string {
  return baseLang(locale) || "en";
}

export const sameLanguage = (a: string, b: string) =>
  baseLang(a) !== "" && baseLang(a) === baseLang(b);

/** The top detection result when it is confident enough and a real language; otherwise null. */
export function pickDetected(
  results: readonly { detectedLanguage?: string; confidence?: number }[] | null | undefined,
): string | null {
  const top = results?.[0];
  if (!top || (top.confidence ?? 0) < MIN_CONFIDENCE) return null;
  const b = baseLang(top.detectedLanguage);
  return b && b !== "und" ? b : null;
}

export type TranslatePlan = "same" | "device" | "google";

/**
 * What the control does: nothing when the text is already in the visitor's language, on-device
 * translation when the browser detected the language and can translate the pair, else the Google link.
 */
export function translatePlan(o: {
  source: string | null;
  target: string;
  canTranslate: boolean;
}): TranslatePlan {
  if (o.source && sameLanguage(o.source, o.target)) return "same";
  return o.source && o.canTranslate ? "device" : "google";
}

/** Link that opens Google Translate with the text filled in. Opening it sends the text to Google. */
export function googleTranslateUrl(text: string, target: string): string {
  let t = text.trim();
  if (t.length > GOOGLE_MAX_CHARS) {
    t = t.slice(0, GOOGLE_MAX_CHARS);
    const cut = t.lastIndexOf(" ");
    if (cut > GOOGLE_MAX_CHARS * 0.8) t = t.slice(0, cut);
  }
  const tl = baseLang(target) || "en";
  return `https://translate.google.com/?sl=auto&tl=${tl}&op=translate&text=${encodeURIComponent(t)}`;
}

/** Plain name of a language code in the visitor's own language; the code itself when unknown. */
export function languageName(code: string, locale = "en"): string {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Whether the control translates by itself when it appears: only on the device, only when the
 * browser already holds the language pack ("available", so nothing is downloaded unasked), and only
 * when the text is in another language than the target. Everything else waits for the button.
 */
export function autoTranslates(o: {
  source: string | null;
  target: string;
  availability: string | null;
}): boolean {
  return !!o.source && !sameLanguage(o.source, o.target) && o.availability === "available";
}
