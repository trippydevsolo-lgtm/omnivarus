import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

import { timeAgo } from "@/lib/signals";

import { interpolate } from "./format";
import { intlTag, type Locale } from "./locales";
import { countOf, lookup, pluralForm, type Messages, type Text } from "./messages";
import { formatNumber, localizeVars } from "./number";

export type { MessageKey } from "./en";
export { msg } from "./messages";
export type { Text } from "./messages";
export type Translate = (key: Text, vars?: Record<string, string | number>) => string;

type I18n = { locale: Locale; tag: string; t: Translate };

const I18nContext = createContext<I18n>({
  locale: "en",
  tag: "en",
  t: (key, vars) => interpolate(lookup({}, key), vars),
});

/** Looks a text up in the right plural form for its count, then fills its placeholders. */
export function translate(
  messages: Messages,
  tag: string,
  key: Text,
  vars?: Record<string, string | number>,
): string {
  const n = countOf(key, vars, tag);
  const form = n === null ? undefined : pluralForm(tag, n);
  // Counts handed over the en-US way ("1,204") are written in the page language ("1.204" in German).
  const out = interpolate(lookup(messages, key, form, tag), localizeVars(vars, tag));
  // Text with no right-to-left letters (English left untranslated) inside a right-to-left page: an invisible left-to-right mark after
  // closing punctuation keeps "run." from showing as ".run".
  if (
    RTL_TAGS.has(tag.split("-")[0]!) &&
    !/[\u0590-\u08ff]/.test(out) &&
    /[^\p{L}\p{N}]$/u.test(out)
  ) {
    return `${out}\u200e`;
  }
  return out;
}

const RTL_TAGS = new Set(["ar", "he", "fa", "ur"]);

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const tag = intlTag(locale);
  const t = useCallback<Translate>(
    (key, vars) => translate(messages, tag, key, vars),
    [messages, tag],
  );
  const value = useMemo(() => ({ locale, tag, t }), [locale, tag, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The current language, its formatting tag and the translate function. */
export function useI18n(): I18n {
  return useContext(I18nContext);
}

export function useT(): Translate {
  return useContext(I18nContext).t;
}

/** Writes a count in the current language: 1,204 / 1.204 / 1 204. Latin digits everywhere. */
export function useNum(): (n: number) => string {
  const { tag } = useContext(I18nContext);
  return useCallback((n: number) => formatNumber(n, tag), [tag]);
}

/** "3h ago" in the current language. */
export function useTimeAgo(): (iso: string | null, now: number) => string {
  const { tag } = useContext(I18nContext);
  return useCallback((iso: string | null, now: number) => timeAgo(iso, now, tag), [tag]);
}
