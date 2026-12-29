import { useRouterState } from "@tanstack/react-router";
import { Languages, X } from "lucide-react";
import { useEffect, useState } from "react";

import { useI18n } from "@/i18n";
import { isDraftLocale, translationHelpUrl } from "@/i18n/locales";

const KEY = "omv_mt_note_hidden";

/**
 * One line under the header when a language other than English is on: the page is machine-translated,
 * with a link to suggest a better wording. Hiding it is kept on this device, per language. Shown only
 * after the page loads, so a visitor who hid it never sees it flash.
 */
export function TranslationNote() {
  const { t, locale } = useI18n();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (locale === "en") return setShown(false);
    let hidden: string[] = [];
    try {
      hidden = JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
    } catch {
      hidden = [];
    }
    setShown(!hidden.includes(locale));
  }, [locale]);
  if (locale === "en" || !shown) return null;
  const hide = () => {
    try {
      const hidden = JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
      localStorage.setItem(KEY, JSON.stringify([...new Set([...hidden, locale])]));
    } catch {
      // Storage blocked: the note hides for this visit only.
    }
    setShown(false);
  };
  return (
    <div
      role="note"
      data-testid="translation-note"
      className="border-b border-border bg-surface px-4 py-1.5 text-xs text-muted-foreground sm:px-6"
    >
      <div className="mx-auto flex max-w-[100rem] items-center gap-2">
        <Languages className="size-3.5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1">
          {t(isDraftLocale(locale) ? "lang.afNote" : "lang.mtNote")}{" "}
          <a
            href={translationHelpUrl(locale, path)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-6 items-center text-foreground underline underline-offset-4 hover:text-signal"
          >
            {t("lang.mtHelp")}
          </a>
        </p>
        <button
          type="button"
          onClick={hide}
          aria-label={t("lang.hideNote")}
          title={t("lang.hideNote")}
          className="-me-2 inline-flex size-11 shrink-0 items-center justify-center transition-colors hover:bg-signal/10 hover:text-signal md:size-8"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
