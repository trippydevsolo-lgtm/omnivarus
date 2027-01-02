// One sector's own history on its page: is the typical repo growing faster or slower than the week
// before, the sector's part of every sector's stars, then its day-by-day chart.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { SectorHistoryChart } from "@/components/sector-history-chart";
import { SectionLabel } from "@/components/repo-bits";
import { StateBox } from "@/components/kit";
import { msg, useI18n, useNum, useT } from "@/i18n";
import { sectorHistoryForQuery } from "@/lib/radar.queries";
import {
  TREND_CHANGE,
  TREND_MIN_DAYS,
  TREND_QUIET,
  TREND_WINDOW,
  type HistoryMetric,
  type SectorDayRow,
  type SectorTrend,
  type TrendHalf,
} from "@/lib/sector-history";
import { dailyPct, sharePct } from "@/lib/small-pct";

type Verdict = NonNullable<SectorTrend["verdict"]> | "none";

const VERDICT: Record<Verdict, { title: string; body: string; tone: string }> = {
  faster: {
    title: msg("Speeding up: the typical repo grew faster than the week before"),
    body: msg("Median daily growth over the last 7 days is at least 20% above the 7 days before."),
    tone: "text-signal",
  },
  steady: {
    title: msg("Holding steady: about the same pace as the week before"),
    body: msg("Median daily growth moved by less than 20% between the two weeks."),
    tone: "text-foreground",
  },
  slower: {
    title: msg("Slowing down: the typical repo grew slower than the week before"),
    body: msg("Median daily growth over the last 7 days is at least 20% below the 7 days before."),
    tone: "text-ice",
  },
  quiet: {
    title: msg("Barely moving: the typical repo gained almost no stars either week"),
    body: msg(
      "Median daily growth stayed under {quiet}% in both weeks, so a change between the two weeks would mean little.",
    ),
    tone: "text-muted-foreground",
  },
  none: {
    title: msg("Not enough history to compare yet"),
    body: msg(
      "A comparison needs two full weeks of recorded days, with a median growth reading on at least {min} days of each.",
    ),
    tone: "text-muted-foreground",
  },
};

function range(h: TrendHalf, tag: string) {
  const f = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(tag, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  return `${f(h.from)} – ${f(h.to)}`;
}

const pct = (v: number | null) => (v === null ? "—" : dailyPct(v));

/** `initial` is the loader's read, so the page renders the same on the server and in the browser. */
export function SectorHistory({
  name,
  initial,
}: {
  name: string;
  initial?: { rows: SectorDayRow[]; trend: SectorTrend; readAt: string } | undefined;
}) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  const [metric, setMetric] = useState<HistoryMetric>("gained");
  const q = useQuery({
    ...sectorHistoryForQuery(name),
    ...(initial ? { initialData: initial } : {}),
  });

  const head = <SectionLabel>{tr("Is it speeding up or slowing down?")}</SectionLabel>;
  if (q.isPending)
    return (
      <div>
        {head}
        <StateBox kind="loading" className="mt-4">
          {tr("Reading sector history…")}
        </StateBox>
      </div>
    );
  if (q.isError)
    return (
      <div>
        {head}
        <StateBox kind="error" className="mt-4" onRetry={() => void q.refetch()}>
          {tr("Sector history could not load.")}
        </StateBox>
      </div>
    );
  const { rows, trend: t } = q.data;
  if (rows.length === 0)
    return (
      <div>
        {head}
        <StateBox kind="warming" className="mt-4">
          {tr(
            "Sector history is being filled in from stored star readings, one day every ten minutes. Check back shortly.",
          )}
        </StateBox>
      </div>
    );
  const v = VERDICT[t.verdict ?? "none"];
  return (
    <div>
      {head}
      <div className="card mt-4 flex-1 space-y-4 p-4">
        <div>
          <p className={`font-display text-base ${v.tone}`}>{tr(v.title)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr(v.body, { min: TREND_MIN_DAYS, quiet: TREND_QUIET })}
          </p>
        </div>
        <dl className="card-stats max-md:grid-flow-row max-md:grid-cols-2 max-md:gap-y-4 [&>div]:flex [&>div]:flex-col [&>div>dt]:mb-auto max-md:[&>div:nth-child(odd)]:ps-0 max-md:[&>div:nth-child(odd)]:shadow-none border-t border-border pt-4">
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("Typical repo, last 7 days")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {t.last?.growth != null ? tr("{n} a day", { n: pct(t.last.growth) }) : "—"}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">{tr("The 7 days before")}</dt>
            <dd className="num mt-auto pt-1 text-lg">
              {t.prev?.growth != null ? tr("{n} a day", { n: pct(t.prev.growth) }) : "—"}
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">
              {t.last
                ? tr("Stars gained, recorded days {range}", { range: range(t.last, tag) })
                : tr("Stars gained, last 7 days")}
            </dt>
            <dd className="num mt-auto pt-1 text-lg">{t.last ? num(t.last.gained) : "—"}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="label-mono text-muted-foreground">
              {tr("Share of all sectors' stars")}
            </dt>
            <dd className="num mt-auto pt-1 text-lg">
              {t.share === null ? "—" : sharePct(t.share)}
            </dd>
          </div>
        </dl>
        {t.last && t.prev ? (
          <p className="text-xs text-muted-foreground">
            {tr("Last 7 days {last}: {gained} stars from up to {measured} measured repos.", {
              last: range(t.last, tag),
              gained: num(t.last.gained),
              measured: num(t.last.measured),
            })}{" "}
            {tr("The 7 days before, {prev}: {gained} stars from up to {measured}.", {
              prev: range(t.prev, tag),
              gained: num(t.prev.gained),
              measured: num(t.prev.measured),
            })}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          {tr(
            "The verdict compares the typical repo's daily star growth, not the sector's total, because Omnivarus adds repos over time and more repos alone would make the total climb. A change of {change}% or more either way counts. Each half is {days} recorded days; the share counts this sector's stars against every sector's over the same {days} days.",
            { change: Math.round(TREND_CHANGE * 100), days: TREND_WINDOW },
          )}
        </p>
      </div>
      <SectorHistoryChart
        rows={rows}
        metric={metric}
        selected={[]}
        only={name}
        onMetric={setMetric}
        className="mt-8"
      />
    </div>
  );
}
