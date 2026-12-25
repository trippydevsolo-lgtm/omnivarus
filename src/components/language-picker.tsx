import { useRouter, useRouterState } from "@tanstack/react-router";
import { Languages } from "lucide-react";
import { useId } from "react";

import { useI18n } from "@/i18n";
import {
  LOCALE_COOKIE,
  LOCALES,
  googleSiteTranslateUrl,
  isDraftLocale,
  isLocale,
  localeDir,
  type Locale,
} from "@/i18n/locales";

const MORE = "__google";

/** Saves the choice on this device (a cookie the server reads) and re-renders the page in place. */
export function setLocale(code: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = code;
  document.documentElement.dir = localeDir(code);
}

/** Header language menu: the 12 shipped languages, plus Google's whole-site translation for the rest. */
export function LanguagePicker() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const href = useRouterState({ select: (s) => s.location.href });
  const id = useId();
  return (
    <div className="relative inline-flex shrink-0 items-center">
      <label htmlFor={id} className="sr-only">
        {t("lang.label")}
      </label>
      <Languages
        className="pointer-events-none absolute start-2.5 size-3.5 text-muted-foreground"
        aria-hidden="true"
      />
      <span
        className="label-mono pointer-events-none absolute start-7 text-muted-foreground max-[20rem]:hidden"
        aria-hidden="true"
      >
        {locale.toUpperCase()}
      </span>
      <select
        id={id}
        value={locale}
        title={t("lang.label")}
        onChange={(e) => {
          const v = e.target.value;
          if (v === MORE) {
            const target = (navigator.language || "en").split("-")[0] ?? "en";
            window.open(googleSiteTranslateUrl(href, target), "_blank", "noopener");
            e.target.value = locale;
            return;
          }
          if (!isLocale(v)) return;
          setLocale(v);
          void router.invalidate();
        }}
        className="label-mono min-h-9 w-[4.75rem] cursor-pointer appearance-none border border-border bg-background py-2 pe-2 ps-7 text-transparent transition-colors hover:border-signal focus-visible:border-signal max-[20rem]:w-9 max-[20rem]:pe-0"
      >
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code} className="text-foreground">
            {isDraftLocale(l.code) ? `${l.name} (${t("lang.inProgress")})` : l.name}
          </option>
        ))}
        <option value={MORE} title={t("lang.moreNote")} className="text-foreground">
          {t("lang.more")}
        </option>
      </select>
    </div>
  );
}
