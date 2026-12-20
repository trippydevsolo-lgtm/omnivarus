import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

import { timeAgo } from "@/lib/signals";

import { interpolate } from "./format";
import { intlTag, type Locale } from "./locales";
import { lookup, type Messages, type Text } from "./messages";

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

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const t = useCallback<Translate>(
    (key, vars) => interpolate(lookup(messages, key), vars),
    [messages],
  );
  const value = useMemo(() => ({ locale, tag: intlTag(locale), t }), [locale, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** The current language, its formatting tag and the translate function. */
export function useI18n(): I18n {
  return useContext(I18nContext);
}

export function useT(): Translate {
  return useContext(I18nContext).t;
}

/** "3h ago" in the current language. */
export function useTimeAgo(): (iso: string | null, now: number) => string {
  const { tag } = useContext(I18nContext);
  return useCallback((iso: string | null, now: number) => timeAgo(iso, now, tag), [tag]);
}
