import { msg } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { Fold } from "@/components/fold";

import { Breadcrumbs, PageHeader } from "@/components/kit";
import { METHOD_CHANGES, PRODUCT_CHANGES, type ChangeEntry } from "@/lib/changelog";
import { byMonth, MONTH_PREVIEW } from "@/lib/changelog-groups";
import { useT } from "@/i18n";

const DESCRIPTION =
  "What's new on Omnivarus, and every dated change to its rules, thresholds and data sources.";

export const Route = createFileRoute("/changelog")({
  head: () => ({
    meta: [
      { title: "Changelog — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Changelog — Omnivarus" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Changelog,
});

const A = "text-signal underline underline-offset-4";

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

function Entries({ items }: { items: ChangeEntry[] }) {
  const tr = useT();
  return (
    <ol className="mt-6 border-l border-border">
      {items.map((e) => (
        <li key={`${e.date}-${e.title}`} className="relative pb-8 pl-6 last:pb-0">
          <span
            aria-hidden="true"
            className="absolute -left-[3px] top-2 size-1.5 rounded-full bg-signal"
          />
          <p className="label-mono text-muted-foreground">
            <time dateTime={e.date}>{day(e.date)}</time>
          </p>
          <h3 className="mt-1 font-bold text-foreground">{tr(e.title)}</h3>
          <p className="mt-1 leading-relaxed text-muted-foreground">{tr(e.body)}</p>
        </li>
      ))}
    </ol>
  );
}

/** One fold per month, newest open; a long month shows its latest entries first. */
function Months({ items, prefix }: { items: ChangeEntry[]; prefix: string }) {
  return (
    <div className="mt-6 border-t border-border">
      {byMonth(items).map((m, i) => (
        <Fold
          key={m.key}
          id={`${prefix}-${m.key}`}
          defaultOpen={i === 0}
          className="border-b border-border"
          bodyClassName="pb-8"
          summary={
            <h3 className="font-display text-xl font-bold">
              {m.label}{" "}
              <span className="label-mono font-normal text-muted-foreground">
                · {m.entries.length} {m.entries.length === 1 ? "entry" : "entries"}
              </span>
            </h3>
          }
        >
          <MonthEntries items={m.entries} label={m.label} />
        </Fold>
      ))}
    </div>
  );
}

function MonthEntries({ items, label }: { items: ChangeEntry[]; label: string }) {
  const tr = useT();
  const [all, setAll] = useState(false);
  const hidden = items.length - MONTH_PREVIEW;
  return (
    <>
      <Entries items={all ? items : items.slice(0, MONTH_PREVIEW)} />
      {hidden > 0 ? (
        <button type="button" className="btn-ghost mt-6" onClick={() => setAll((v) => !v)}>
          {all
            ? tr("Show the latest {monthPreview} only", { monthPreview: MONTH_PREVIEW })
            : tr("Show {hidden} more from {label}", { hidden, label })}
        </button>
      ) : null}
    </>
  );
}

function Changelog() {
  const tr = useT();
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr("Changelog")}</span>
            </Breadcrumbs>
          }
          label={tr("Updates")}
          title={tr("Changelog")}
          intro={tr(
            "What shipped, and every change to how Omnivarus measures. Rule changes are dated so you can tell which rules a number or a call was made under.",
          )}
        />
        <nav
          aria-label={tr("Changelog sections")}
          className="label-mono mt-6 flex flex-wrap gap-x-5 gap-y-2"
        >
          <a href="#whats-new" className={A}>
            {tr("What's new")}
          </a>
          <a href="#method" className={A}>
            {tr("Method changes")}
          </a>
          <Link to="/roadmap" className={A}>
            {tr("What's next")}
          </Link>
          <a href="/feeds/changelog.xml" className={A}>
            {tr("RSS: changelog")}
          </a>
          <a href="/feeds/calls.xml" className={A}>
            {tr("RSS: calls")}
          </a>
        </nav>
        <section
          id="whats-new"
          className="mt-12 scroll-mt-[calc(var(--header-h)+2rem)] border-t border-border pt-8"
        >
          <h2 className="font-display text-2xl font-bold">{tr("What's new")}</h2>
          <Months items={PRODUCT_CHANGES} prefix="new" />
        </section>
        <section
          id="method"
          className="mt-12 scroll-mt-[calc(var(--header-h)+2rem)] border-t border-border pt-8"
        >
          <h2 className="font-display text-2xl font-bold">{tr("Method changes")}</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            <Rich
              text={msg(
                "Changes to scoring, labels, thresholds, filters and data sources. The current rules are on the <0>Method page</0> .",
              )}
              parts={[<Link to="/docs" className={A} />]}
            />
          </p>
          <Months items={METHOD_CHANGES} prefix="method" />
        </section>
      </div>
    </div>
  );
}
