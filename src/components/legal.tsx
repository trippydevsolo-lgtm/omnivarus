import { Link } from "@tanstack/react-router";
import { previewText } from "@/lib/feeds";
import type { ReactNode } from "react";

import { Breadcrumbs, PageHeader } from "@/components/kit";
import { useI18n } from "@/i18n";

export const LEGAL_UPDATED = "21 December 2026";
/** Received by Resend for omnivarus.dev and forwarded to the owner's inbox. */
export const LEGAL_EMAIL = "legal@omnivarus.dev";
export const PRIVACY_EMAIL = "privacy@omnivarus.dev";
export const SECURITY_EMAIL = "security@omnivarus.dev";
/** Who runs Omnivarus, exactly as the operator gave it. Change both with the Terms and changelog. */
export const LEGAL_OPERATOR = "MA AMOD";
export const LEGAL_COUNTRY = "South Africa";
const A = "text-signal underline underline-offset-4";

/** One layout for Terms, Privacy, Cookies and the Disclaimer. */
export function LegalPage({
  title,
  intro,
  sections,
  updated,
}: {
  title: string;
  intro: string;
  updated?: string;
  sections: { heading: string; body: ReactNode[] }[];
}) {
  const { t: tr, locale } = useI18n();
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr(title)}</span>
            </Breadcrumbs>
          }
          label={tr("Last updated {date}", { date: updated ?? LEGAL_UPDATED })}
          title={tr(title)}
          intro={tr(intro)}
        />
        <nav
          aria-label={tr("Legal pages")}
          className="label-mono mt-6 flex flex-wrap gap-x-5 gap-y-1 [&_a]:inline-flex [&_a]:min-h-6 [&_a]:items-center"
        >
          <Link to="/terms" className={A}>
            {tr("Terms")}
          </Link>
          <Link to="/privacy" className={A}>
            {tr("Privacy")}
          </Link>
          <Link to="/cookies" className={A}>
            {tr("Cookies")}
          </Link>
          <Link to="/disclaimer" className={A}>
            {tr("Disclaimer")}
          </Link>
          <Link to="/takedown" className={A}>
            {tr("Takedown")}
          </Link>
        </nav>
        {locale !== "en" ? (
          <p className="mt-6 border border-border p-3 text-sm text-muted-foreground">
            {tr(
              "This page is a translation for convenience. The English version is the one that applies if the two differ.",
            )}
          </p>
        ) : null}
        <div className="mt-10 space-y-10">
          {sections.map((s) => (
            <section key={s.heading}>
              <h2 className="font-display text-xl font-bold">{tr(s.heading)}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {s.body.map((p, i) => (
                  <p key={i}>{typeof p === "string" ? tr(p) : p}</p>
                ))}
              </div>
            </section>
          ))}
          <section>
            <h2 className="font-display text-xl font-bold">{tr("Contact")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {tr("Omnivarus is run by {operator}, in {country}.", {
                operator: LEGAL_OPERATOR,
                country: tr(LEGAL_COUNTRY),
              })}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {tr("Legal questions, corrections and takedowns:")}{" "}
              <a href={`mailto:${LEGAL_EMAIL}`} className={A}>
                {LEGAL_EMAIL}
              </a>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {tr("Privacy and data requests:")}{" "}
              <a href={`mailto:${PRIVACY_EMAIL}`} className={A}>
                {PRIVACY_EMAIL}
              </a>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {tr("Security problems:")}{" "}
              <a href={`mailto:${SECURITY_EMAIL}`} className={A}>
                {SECURITY_EMAIL}
              </a>{" "}
              {tr("Anything else:")}{" "}
              <Link to="/contact" className={A}>
                {tr("Contact form")}
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export const legalHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} — Omnivarus` },
    { name: "description", content: description },
    { property: "og:title", content: previewText(`${title} — Omnivarus`) },
    { property: "og:description", content: previewText(description) },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
