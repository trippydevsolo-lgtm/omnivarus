/**
 * The languages Omnivarus ships translated. English is the source; the rest live in ./locales/<code>.json.
 * "draft" marks a language still mostly in English: the picker says it is in progress.
 */
export const LOCALES = [
  { code: "en", name: "English", english: "English", dir: "ltr" },
  { code: "fr", name: "Français", english: "French", dir: "ltr" },
  { code: "es", name: "Español", english: "Spanish", dir: "ltr" },
  { code: "pt", name: "Português", english: "Portuguese", dir: "ltr" },
  { code: "de", name: "Deutsch", english: "German", dir: "ltr" },
  { code: "zh", name: "中文", english: "Chinese (Simplified)", dir: "ltr" },
  { code: "ja", name: "日本語", english: "Japanese", dir: "ltr" },
  { code: "ko", name: "한국어", english: "Korean", dir: "ltr" },
  { code: "hi", name: "हिन्दी", english: "Hindi", dir: "ltr" },
  { code: "ar", name: "العربية", english: "Arabic", dir: "rtl" },
  { code: "ru", name: "Русский", english: "Russian", dir: "ltr" },
  { code: "af", name: "Afrikaans", english: "Afrikaans", dir: "ltr" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

/** A language still mostly in English. */
export function isDraftLocale(code: Locale): boolean {
  const l = LOCALES.find((x) => x.code === code) as { draft?: boolean } | undefined;
  return !!l?.draft;
}

/** Where to suggest a better translation: a GitHub issue form, prefilled with the language. */
export function translationHelpUrl(code: Locale, page: string): string {
  const url = new URL("https://github.com/trippydevsolo-lgtm/omnivarus/issues/new");
  url.searchParams.set("template", "translation.yml");
  url.searchParams.set("language", LOCALES.find((l) => l.code === code)?.english ?? code);
  url.searchParams.set("page", `https://omnivarus.dev${page}`);
  return url.toString();
}
export const DEFAULT_LOCALE: Locale = "en";

/** The device's saved choice. A cookie so the server renders the page in that language: no flash of English. */
export const LOCALE_COOKIE = "omv_lang";

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && LOCALES.some((l) => l.code === v);
}

export function localeDir(code: Locale): "ltr" | "rtl" {
  return LOCALES.find((l) => l.code === code)?.dir ?? "ltr";
}

/** BCP 47 tag for number and date formatting. */
export function intlTag(code: Locale): string {
  return code === "zh" ? "zh-CN" : code;
}

/** Reads the language cookie out of a Cookie header or document.cookie. */
export function localeFromCookie(cookie: string | null | undefined): Locale {
  if (!cookie) return DEFAULT_LOCALE;
  for (const part of cookie.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === LOCALE_COOKIE) {
      const value = decodeURIComponent(v.join("="));
      return isLocale(value) ? value : DEFAULT_LOCALE;
    }
  }
  return DEFAULT_LOCALE;
}

/**
 * Google's whole-site translation for languages we don't ship. Google serves the page from its own
 * address, so sign-in and live updates may not work there; the picker says so.
 */
export function googleSiteTranslateUrl(pathAndSearch: string, target: string): string {
  const url = new URL(`https://omnivarus-dev.translate.goog${pathAndSearch}`);
  url.searchParams.set("_x_tr_sl", "en");
  url.searchParams.set("_x_tr_tl", target);
  url.searchParams.set("_x_tr_hl", target);
  return url.toString();
}
