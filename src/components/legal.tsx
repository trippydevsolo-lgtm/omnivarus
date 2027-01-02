import { Link } from "@tanstack/react-router";
import { previewText } from "@/lib/feeds";
import type { ReactNode } from "react";

import { Breadcrumbs, PageHeader, rank2 } from "@/components/kit";
import { useI18n } from "@/i18n";

export const LEGAL_UPDATED = "27 December 2026";
/** Received by Resend for omnivarus.dev and forwarded to the owner's inbox. */
export const LEGAL_EMAIL = "legal@omnivarus.dev";
export const PRIVACY_EMAIL = "privacy@omnivarus.dev";
export const SECURITY_EMAIL = "security@omnivarus.dev";
/** Who runs Omnivarus, exactly as the operator gave it. Change both with the Terms and changelog. */
export const LEGAL_OPERATOR = "MA AMOD";
export const LEGAL_COUNTRY = "South Africa";
const A = "text-signal underline underline-offset-4";
const TAB =
  "label-mono inline-flex min-h-11 items-center whitespace-nowrap border px-3 transition-colors md:min-h-9";
const LEGAL_LINKS = [
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
  ["/cookies", "Cookies"],
  ["/disclaimer", "Disclaimer"],
  ["/takedown", "Takedown"],
] as const;
/** Anchor for a section, from its English heading so links work in every language. */
const secId = (h: string) =>
  h
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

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
      <div className="mx-auto max-w-3xl">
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
          className="card mt-6 flex-row flex-wrap justify-center gap-1.5 p-2"
        >
          {LEGAL_LINKS.map(([to, label]) => (
            <Link
              key={to}
              to={to}
              className={TAB}
              activeProps={{ className: "is-on border-signal" }}
              inactiveProps={{
                className:
                  "border-border text-muted-foreground hover:border-signal hover:text-foreground",
              }}
            >
              {tr(label)}
            </Link>
          ))}
        </nav>
        {locale !== "en" ? (
          <p className="card mt-4 p-4 text-sm leading-relaxed text-muted-foreground">
            <span className="card-tab -ms-4 -mt-4 mb-3" data-tone="warn">
              {tr("Translation")}
            </span>
            {tr(
              "This page is a translation for convenience. The English version is the one that applies if the two differ.",
            )}
          </p>
        ) : null}
        <nav aria-label={tr("On this page")} className="card mt-4 p-4">
          <p className="label-mono text-muted-foreground">{tr("On this page")}</p>
          <ol className="mt-2 grid gap-x-6 sm:grid-cols-2">
            {[...sections.map((x) => x.heading), "Contact"].map((h, i) => (
              <li key={h}>
                <a
                  href={`#${secId(h)}`}
                  className="flex min-h-11 items-baseline gap-3 py-2 text-sm text-foreground hover:text-signal md:min-h-9"
                >
                  <span className="label-mono text-muted-foreground">{rank2(i + 1)}</span>
                  <span>{tr(h)}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="mt-12 space-y-12">
          {sections.map((s, i) => (
            <section
              key={s.heading}
              id={secId(s.heading)}
              className="scroll-mt-[calc(var(--header-h)+1.5rem)]"
            >
              <p className="label-mono text-signal">{rank2(i + 1)}</p>
              <h2 className="display-sm mt-1">{tr(s.heading)}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {s.body.map((p, i) => (
                  <p key={i}>{typeof p === "string" ? tr(p) : p}</p>
                ))}
              </div>
            </section>
          ))}
          <section
            id={secId("Contact")}
            className="card scroll-mt-[calc(var(--header-h)+1.5rem)] p-5"
          >
            <p className="label-mono text-signal">{rank2(sections.length + 1)}</p>
            <h2 className="display-sm mt-1">{tr("Contact")}</h2>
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
