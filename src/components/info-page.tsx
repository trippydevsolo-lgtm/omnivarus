// Shared bits for the About, Public API, Support and Pricing pages: one wrapper and one card.
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Breadcrumbs, PageHeader } from "@/components/kit";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

export const INFO_A = "text-signal underline underline-offset-4";

export function InfoPage({
  crumb,
  label,
  title,
  intro,
  children,
}: {
  crumb: string;
  label: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const tr = useT();
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr(crumb)}</span>
            </Breadcrumbs>
          }
          label={tr(label)}
          title={tr(title)}
          intro={tr(intro)}
        />
      </div>
      <div className="mx-auto mt-10 max-w-5xl space-y-12">{children}</div>
    </div>
  );
}

/** A section heading over its cards. */
export function InfoSection({
  id,
  title,
  intro,
  children,
}: {
  id?: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  const tr = useT();
  return (
    <section id={id} className="scroll-mt-[calc(var(--header-h)+1.5rem)]">
      <h2 className="display-sm">{tr(title)}</h2>
      {intro ? <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{tr(intro)}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** A matte card with an optional notched tab, body text and footer. */
export function InfoCard({
  tab,
  tone,
  title,
  children,
  foot,
  className,
  level = 3,
}: {
  /** Heading level of the title: 2 for cards that sit straight under the page title. */
  level?: 2 | 3;
  tab?: ReactNode;
  tone?: "signal" | "warn";
  title?: ReactNode;
  children?: ReactNode;
  foot?: ReactNode;
  className?: string;
}) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <div className={cn("card", className)}>
      {tab ? (
        <p className="card-tab" data-tone={tone}>
          {tab}
        </p>
      ) : null}
      <div className={cn("flex-1 px-5 pb-5", tab ? "pt-3" : "pt-5")}>
        {title ? <H className="font-bold leading-snug text-foreground">{title}</H> : null}
        {children ? (
          <div
            className={cn(
              "space-y-2 text-sm leading-relaxed text-muted-foreground",
              title && "mt-2",
            )}
          >
            {children}
          </div>
        ) : null}
      </div>
      {foot ? <div className="card-foot px-5 py-3">{foot}</div> : null}
    </div>
  );
}

/** A code line people copy: wraps rather than scrolling sideways. */
export function CodeLine({ children }: { children: string }) {
  return (
    <code className="well block px-3 py-2 font-mono text-xs leading-6 text-foreground [overflow-wrap:anywhere]">
      {children}
    </code>
  );
}
