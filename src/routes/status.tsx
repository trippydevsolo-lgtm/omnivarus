import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox } from "@/components/kit";
import { msg, useI18n, useT } from "@/i18n";
import { UPTIME_WINDOWS, type Overall, type StatusView } from "@/lib/status";
import { getStatus } from "@/lib/status.functions";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "Is Omnivarus up? Live uptime from a check every five minutes, and how many errors the site caught each day.";

export const Route = createFileRoute("/status")({
  head: () => ({
    meta: [
      { title: "Status — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Status — Omnivarus" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Status,
});

const WRAP = "mx-auto max-w-[100rem] px-4 py-12 sm:px-6";
const WINDOW_LABEL: Record<(typeof UPTIME_WINDOWS)[number], string> = {
  "24h": msg("Last 24 hours"),
  "7d": msg("Last 7 days"),
  "30d": msg("Last 30 days"),
};
const time = (iso: string, tag: string) =>
  new Date(iso).toLocaleString(tag, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }) + " UTC";

function Status() {
  const tr = useT();
  const q = useQuery({
    queryKey: ["status"],
    queryFn: () => getStatus(),
    refetchInterval: 5 * 60 * 1000,
  });
  return (
    <div className={WRAP}>
      <div className="max-w-3xl">
        <PageHeader
          crumbs={
            <Breadcrumbs>
              <Link to="/">{tr("Radar")}</Link>
              <span>{tr("Status")}</span>
            </Breadcrumbs>
          }
          label={tr("Live")}
          title={tr("Status")}
          intro={tr(
            "Whether omnivarus.dev is up, from a check every five minutes, and how many errors the site caught each day. Counts only: no error details and nothing about visitors.",
          )}
        />
        <p className="mt-3 text-sm">
          <DocsLink to="status">{tr("How this works")}</DocsLink>
        </p>
      </div>
      {q.isPending ? (
        <StateBox kind="loading" className="mt-8">
          {tr("Loading status")}
        </StateBox>
      ) : q.isError ? (
        <StateBox kind="error" className="mt-8" onRetry={() => void q.refetch()}>
          {tr("Status could not be loaded.")}
        </StateBox>
      ) : (
        <Board view={q.data} />
      )}
      <p className="mt-10 max-w-3xl text-sm text-muted-foreground">
        {tr("Something broken that this page doesn't show?")}{" "}
        <Link
          to="/contact"
          search={{ topic: "bug" }}
          className="text-signal underline underline-offset-4"
        >
          {tr("Tell us")}
        </Link>
        .
      </p>
    </div>
  );
}

function Board({ view }: { view: StatusView }) {
  const tr = useT();
  if (!view.connected) {
    return (
      <StateBox className="mt-8">
        {tr(
          "Live status isn't connected yet. The site is answering, since you can read this page; uptime and error counts appear here once the status link to Sentry is set up.",
        )}
      </StateBox>
    );
  }
  const max = Math.max(1, ...view.errorsByDay.map((d) => d.count));
  return (
    <>
      <Headline overall={view.overall} checkedAt={view.checkedAt} />
      <Panel
        level={2}
        className="mt-8"
        title={tr("Uptime")}
        note={tr("Share of five-minute checks of the home page that got an answer in time.")}
      >
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {UPTIME_WINDOWS.map((w) => (
            <li key={w} className="border border-border p-4">
              <p className="label-mono text-muted-foreground">{tr(WINDOW_LABEL[w])}</p>
              <p className="mt-1 font-display text-3xl font-black">
                {view.uptime[w] === null ? "—" : `${view.uptime[w]}%`}
              </p>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel
        level={2}
        className="mt-8"
        title={tr("Errors caught per day")}
        note={tr(
          "Every error a page or our server reported, last 14 days, in UTC days. One broken visit can report several. A spike means we're looking at it.",
        )}
      >
        {view.errorsByDay.length === 0 ? (
          <StateBox>{tr("No error counts yet.")}</StateBox>
        ) : (
          <ol className="flex h-40 items-end gap-1" aria-label={tr("Errors caught per day")}>
            {view.errorsByDay.map((d) => (
              <li key={d.day} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                <span className="sr-only">
                  {d.day}: {d.count}
                </span>
                <span
                  aria-hidden="true"
                  title={`${d.day}: ${d.count}`}
                  className={cn("block w-full", d.count > 0 ? "bg-warn" : "bg-border")}
                  style={{ height: `${Math.max(3, (d.count / max) * 100)}%` }}
                />
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}

function Headline({ overall, checkedAt }: { overall: Overall; checkedAt: string }) {
  const { t: tr, tag } = useI18n();
  const text: Record<Overall, string> = {
    up: msg("All systems normal"),
    down: msg("The site is having trouble"),
    unknown: msg("Status unknown right now"),
  };
  return (
    <section
      role="status"
      className={cn(
        "mt-8 max-w-3xl border-2 p-5",
        overall === "up"
          ? "border-signal"
          : overall === "down"
            ? "border-warn bg-warn/10"
            : "border-border",
      )}
    >
      <p className="flex items-center gap-3 font-display text-2xl font-black">
        <span
          aria-hidden="true"
          className={cn(
            "inline-block size-3 rounded-full",
            overall === "up" ? "bg-signal" : overall === "down" ? "bg-warn" : "bg-muted-foreground",
          )}
        />
        {tr(text[overall])}
      </p>
      <p className="label-mono mt-2 text-muted-foreground">
        {tr("Updated {time}. Refreshes every five minutes.", { time: time(checkedAt, tag) })}
      </p>
    </section>
  );
}
