import { queryOptions, useQuery } from "@tanstack/react-query";
import { previewText } from "@/lib/feeds";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Breadcrumbs, DocsLink, PageHeader, Panel, StateBox } from "@/components/kit";
import { msg, useI18n, useT } from "@/i18n";
import { siteStatusQuery } from "@/lib/site-status.queries";
import {
  BAR_DAYS,
  UPTIME_WINDOWS,
  type Component,
  type DayBar,
  type Health,
  type Overall,
  type ResponseTimes,
  type StatusView,
} from "@/lib/status";
import { getStatus } from "@/lib/status.functions";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "Is Omnivarus up? Live uptime from a check every five minutes, 90 days of daily uptime, answer times, when our data jobs last ran and how many errors the site caught each day.";

const statusQuery = queryOptions({
  queryKey: ["status"],
  queryFn: () => getStatus(),
  staleTime: 5 * 60 * 1000,
  refetchInterval: 5 * 60 * 1000,
});

export const Route = createFileRoute("/status")({
  head: () => ({
    meta: [
      { title: "Status — Omnivarus" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: previewText("Status — Omnivarus") },
      { property: "og:description", content: previewText(DESCRIPTION) },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  // Loaded on the server so the page arrives whole: no loading box swapping for the board (layout jump).
  loader: ({ context }) => context.queryClient.ensureQueryData(statusQuery).catch(() => undefined),
  component: Status,
});

const WRAP = "mx-auto max-w-[100rem] px-4 py-12 sm:px-6";
const WINDOW_LABEL: Record<(typeof UPTIME_WINDOWS)[number], string> = {
  "24h": msg("Last 24 hours"),
  "7d": msg("Last 7 days"),
  "30d": msg("Last 30 days"),
};
// Built by hand, not with toLocaleString: the server and the browser can format dates differently,
// and this page is rendered on the server, so any difference breaks hydration.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const time = (iso: string, _tag?: string) => {
  const d = new Date(iso);
  const hm = d.toISOString().slice(11, 16);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hm} UTC`;
};

function Status() {
  const tr = useT();
  // The loader's answer travels with the page; without initialData the browser would start from
  // a loading box and not match the server's HTML.
  const loaded = Route.useLoaderData();
  const q = useQuery(loaded ? { ...statusQuery, initialData: loaded } : statusQuery);
  return (
    <div className={WRAP}>
      <div className="mx-auto max-w-3xl">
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
            "Whether omnivarus.dev is up, from a check every five minutes, when each of our data jobs last ran, and how many errors the site caught each day. Counts only: no error details and nothing about visitors.",
          )}
        />
        <p className="mt-3 text-sm">
          <DocsLink to="status">{tr("How this works")}</DocsLink>
        </p>
      </div>
      {q.isPending ? (
        <StateBox kind="loading" className="mt-8 min-h-[60rem]">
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

export function Board({ view }: { view: StatusView }) {
  const tr = useT();
  const max = Math.max(1, ...view.errorsByDay.map((d) => d.count));
  return (
    <>
      {view.connected ? (
        <Headline
          overall={view.overall}
          checkedAt={view.checkedAt}
          late={
            view.components.filter(
              (c) => c.id !== "site" && (c.health === "slow" || c.health === "down"),
            ).length
          }
        />
      ) : (
        <StateBox className="mt-8 max-w-3xl">
          {tr(
            "Uptime from Sentry isn't connected right now. The site is answering, since you can read this page, and our own jobs are listed below.",
          )}
        </StateBox>
      )}
      <Maintenance />
      <Panel
        level={2}
        className="mt-8"
        title={tr("Parts of Omnivarus")}
        note={tr(
          "Each part and when it last did its work. Slow means a job is running late; nothing is lost, numbers are just older than usual.",
        )}
      >
        {view.components.length === 0 ? (
          <StateBox>{tr("No parts could be read right now.")}</StateBox>
        ) : (
          <ul className="card divide-y divide-border">
            {view.components.map((c) => (
              <PartRow key={c.id} part={c} now={Date.parse(view.checkedAt)} />
            ))}
          </ul>
        )}
      </Panel>
      {view.connected ? (
        <>
          <Panel
            level={2}
            className="mt-8"
            title={tr("Uptime")}
            note={tr("Share of five-minute checks of the home page that got an answer in time.")}
          >
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {UPTIME_WINDOWS.map((w) => (
                <li key={w} className="card p-4">
                  <p className="label-mono text-muted-foreground">{tr(WINDOW_LABEL[w])}</p>
                  <p className="display-lg mt-1 tabular-nums">
                    {view.uptime[w] === null ? "—" : `${view.uptime[w]}%`}
                  </p>
                  <Measured days={view.days} window={w} />
                </li>
              ))}
            </ul>
            <DayBars days={view.days} />
          </Panel>
          <Panel
            level={2}
            className="mt-8"
            title={tr("Answer time")}
            note={tr(
              "How long the home page took to answer Sentry's checks from US regions, last 24 hours. Failed checks are left out. Visitors near a Cloudflare edge usually get it faster.",
            )}
          >
            <Answer response={view.response} />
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
              <ol
                className="card h-48 flex-row items-end gap-1 p-4"
                aria-label={tr("Errors caught per day")}
              >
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
      ) : null}
    </>
  );
}

const PART_NAME: Record<Component["id"], string> = {
  site: msg("Website"),
  data: msg("Hourly star readings"),
  scans: msg("Q-Day scans"),
  record: msg("Tamper-proof Calls record"),
  github: msg("GitHub API headroom"),
};
const PART_WHAT: Record<Component["id"], string> = {
  site: msg("omnivarus.dev answering Sentry's five-minute check"),
  data: msg("Last sweep that pulled fresh numbers from GitHub"),
  scans: msg("Last post-quantum scan of a repo's files"),
  record: msg("Last daily fingerprint file of every Call"),
  github: msg("Share of our hourly GitHub allowance left"),
};
const HEALTH_LABEL: Record<Health, string> = {
  ok: msg("Normal"),
  slow: msg("Running late"),
  down: msg("Stopped"),
  unknown: msg("No reading"),
};
const HEALTH_DOT: Record<Health, string> = {
  ok: "bg-signal",
  slow: "bg-warn",
  down: "bg-destructive",
  unknown: "bg-muted-foreground",
};

function ago(iso: string, now: number, tr: ReturnType<typeof useT>): string {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (mins < 1) return tr("just now");
  if (mins < 60) return tr("{n} min ago", { n: mins });
  const hours = Math.round(mins / 60);
  if (hours < 48) return tr("{n} h ago", { n: hours });
  return tr("{n} days ago", { n: Math.round(hours / 24) });
}

/**
 * Why Q-Day scans are quiet, in numbers: sector history goes first in their tick, and each scan
 * covers one library per ten-minute tick. Says nothing when no library is due.
 */
function ScanQueueNote({ part }: { part: Component }) {
  const tr = useT();
  if (part.id !== "scans" || !part.due) return null;
  const hours = Math.max(1, Math.ceil(part.due / 6));
  const text = part.historyDays
    ? tr(
        "Waiting while sector history fills in: {days} days left, one every 10 minutes. Then {n} libraries due for their weekly rescan go one every 10 minutes, about {hours} h.",
        { days: part.historyDays, n: part.due, hours },
      )
    : tr("{n} libraries due for their weekly rescan, one every 10 minutes: about {hours} h.", {
        n: part.due,
        hours,
      });
  return <p className="mt-1 text-sm text-foreground/85">{text}</p>;
}

/** `now` is when the status was read, the same on server and browser, so the page hydrates cleanly. */
function PartRow({ part, now }: { part: Component; now: number }) {
  const { t: tr, tag } = useI18n();
  const when =
    part.id === "github"
      ? part.headroom == null
        ? "—"
        : tr("{n}% left", { n: part.headroom })
      : part.at
        ? part.id === "site"
          ? tr("Checked {when}", { when: ago(part.at, now, tr) })
          : ago(part.at, now, tr)
        : "—";
  return (
    <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="font-semibold break-words">{tr(PART_NAME[part.id])}</p>
        <p className="text-sm text-muted-foreground">{tr(PART_WHAT[part.id])}</p>
        <ScanQueueNote part={part} />
      </div>
      <p className="label-mono flex shrink-0 items-center gap-2 sm:text-right">
        <span
          aria-hidden="true"
          className={cn("inline-block size-2.5 rounded-full", HEALTH_DOT[part.health])}
        />
        <span>{tr(HEALTH_LABEL[part.health])}</span>
        <span className="text-muted-foreground" title={part.at ? time(part.at, tag) : undefined}>
          · {when}
        </span>
      </p>
    </li>
  );
}

const BAR_CLASS: Record<DayBar["state"], string> = {
  up: "bg-signal",
  partial: "bg-warn",
  down: "bg-destructive",
  none: "bg-border",
};

function DayBars({ days }: { days: DayBar[] }) {
  const tr = useT();
  if (days.length === 0) return null;
  const measured = days.filter((d) => d.state !== "none").length;
  return (
    <figure className="card mt-4 p-4">
      <figcaption className="label-mono flex flex-wrap justify-between gap-2 text-muted-foreground">
        <span>{tr("Each bar is one UTC day, last {n} days", { n: BAR_DAYS })}</span>
        <span>{tr("{n} days measured", { n: measured })}</span>
      </figcaption>
      <ol
        className="mt-2 grid h-10 gap-px"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        aria-label={tr("Daily uptime")}
      >
        {days.map((d) => {
          const label =
            d.state === "none" ? tr("{day}: no data", { day: d.day }) : `${d.day}: ${d.pct ?? 0}%`;
          return (
            <li key={d.day} className={cn("h-full", BAR_CLASS[d.state])} title={label}>
              <span className="sr-only">{label}</span>
            </li>
          );
        })}
      </ol>
      <p className="label-mono mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
        <Key cls="bg-signal" text={tr("Every check passed")} />
        <Key cls="bg-warn" text={tr("Some failed")} />
        <Key cls="bg-destructive" text={tr("Down most of the day")} />
        <Key cls="bg-border" text={tr("No data: before the check began or not measured")} />
      </p>
    </figure>
  );
}

function Key({ cls, text }: { cls: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden="true" className={cn("inline-block size-2.5", cls)} />
      {text}
    </span>
  );
}

const sec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function Answer({ response }: { response: ResponseTimes | null }) {
  const tr = useT();
  if (!response) return <StateBox>{tr("No answer times yet.")}</StateBox>;
  const top = Math.max(1, ...response.recent);
  return (
    <>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <li className="card p-4">
          <p className="label-mono text-muted-foreground">{tr("Typical")}</p>
          <p className="display-lg mt-1 tabular-nums">{sec(response.p50)}</p>
        </li>
        <li className="card p-4">
          <p className="label-mono text-muted-foreground">{tr("Slowest 5%")}</p>
          <p className="display-lg mt-1 tabular-nums">{sec(response.p95)}</p>
        </li>
        <li className="card p-4">
          <p className="label-mono text-muted-foreground">{tr("Checks counted")}</p>
          <p className="display-lg mt-1 tabular-nums">{response.checks}</p>
        </li>
      </ul>
      <ol
        className="card mt-4 h-24 flex-row items-end gap-px p-4"
        aria-label={tr("Latest answer times")}
      >
        {response.recent.map((ms, i) => (
          <li key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            <span className="sr-only">{sec(ms)}</span>
            <span
              aria-hidden="true"
              className="block w-full bg-signal/70"
              style={{ height: `${Math.max(4, (ms / top) * 100)}%` }}
            />
          </li>
        ))}
      </ol>
    </>
  );
}

function Maintenance() {
  const tr = useT();
  const q = useQuery(siteStatusQuery);
  if (!q.data?.on) return null;
  return (
    <div role="status" className="card mt-4 max-w-3xl">
      <p className="card-tab" data-tone="warn">
        {tr("Maintenance")}
      </p>
      <p className="px-5 pt-3 pb-5 text-sm">{q.data.message}</p>
    </div>
  );
}

/** Under a 7- or 30-day figure while the check is younger than the window, so 100% isn't read as a full month. */
function Measured({
  days,
  window: w,
}: {
  days: DayBar[];
  window: (typeof UPTIME_WINDOWS)[number];
}) {
  const tr = useT();
  const span = w === "7d" ? 7 : w === "30d" ? 30 : 0;
  if (!span || days.length === 0) return null;
  const n = days.slice(-span).filter((d) => d.state !== "none").length;
  if (n >= span) return null;
  return (
    <p className="label-mono mt-1 text-muted-foreground">
      {tr("{n} of {span} days measured", { n, span })}
    </p>
  );
}

function Headline({
  overall,
  checkedAt,
  late,
}: {
  overall: Overall;
  checkedAt: string;
  /** Our own jobs running late or stopped. The site can be up while one of them is behind. */
  late: number;
}) {
  const { t: tr, tag } = useI18n();
  const behind = overall === "up" && late > 0;
  const text: Record<Overall, string> = {
    up: msg("All systems normal"),
    down: msg("The site is having trouble"),
    unknown: msg("Status unknown right now"),
  };
  return (
    <section role="status" className="card card-wide mt-8">
      {/* Green only when everything is normal; amber when the site is down or a part runs late. */}
      <p
        className="card-tab"
        data-tone={behind || overall === "down" ? "warn" : overall === "up" ? "signal" : undefined}
      >
        {tr("Status")}
      </p>
      <div className="px-5 pt-4 pb-5">
        <p className="display-md flex items-center gap-3">
          <span
            aria-hidden="true"
            className={cn(
              "inline-block size-3 rounded-full",
              behind
                ? "bg-warn"
                : overall === "up"
                  ? "bg-signal"
                  : overall === "down"
                    ? "bg-warn"
                    : "bg-muted-foreground",
            )}
          />
          {behind
            ? late === 1
              ? tr("Site up, 1 part running late")
              : tr("Site up, {n} parts running late", { n: late })
            : tr(text[overall])}
        </p>
        <p className="label-mono mt-2 text-muted-foreground">
          {tr("Updated {time}. Refreshes every five minutes.", { time: time(checkedAt, tag) })}
        </p>
      </div>
    </section>
  );
}
