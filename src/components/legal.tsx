import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Breadcrumbs, PageHeader } from "@/components/kit";

export const LEGAL_UPDATED = "19 December 2026";
export const LEGAL_EMAIL = "trippydevsolo@gmail.com";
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
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">Radar</Link>
              <span>{title}</span>
            </Breadcrumbs>
          }
          label={`Last updated ${updated ?? LEGAL_UPDATED}`}
          title={title}
          intro={intro}
        />
        <nav aria-label="Legal pages" className="label-mono mt-6 flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/terms" className={A}>
            Terms
          </Link>
          <Link to="/privacy" className={A}>
            Privacy
          </Link>
          <Link to="/cookies" className={A}>
            Cookies
          </Link>
          <Link to="/disclaimer" className={A}>
            Disclaimer
          </Link>
          <Link to="/takedown" className={A}>
            Takedown
          </Link>
        </nav>
        <div className="mt-10 space-y-10">
          {sections.map((s) => (
            <section key={s.heading}>
              <h2 className="font-display text-xl font-bold">{s.heading}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {s.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </section>
          ))}
          <section>
            <h2 className="font-display text-xl font-bold">Contact</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Omnivarus is run by {LEGAL_OPERATOR}, in {LEGAL_COUNTRY}.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Questions, data requests and reports:{" "}
              <a href={`mailto:${LEGAL_EMAIL}`} className={A}>
                {LEGAL_EMAIL}
              </a>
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
    { property: "og:title", content: `${title} — Omnivarus` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
