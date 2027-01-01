// Latest Calls on the home Early Signal chapter. Loads the stored track record only when near the screen.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { Outcome, day } from "@/components/call-receipt";
import { DocsLink, StateBox } from "@/components/kit";
import { LazyInView } from "@/components/lazy-in-view";
import type { CallRow } from "@/components/call-receipt";
import { HIT_7D, rateText } from "@/lib/early";
import { latestCalled } from "@/lib/landing-called";
import { callsQuery } from "@/lib/radar.queries";

import { useNum, useT } from "@/i18n";

export type HitRecord = {
  calls: number;
  checked7: number;
  hits7: number;
  checked30: number;
  hits30: number;
};

function CallLine({ c, n }: { c: CallRow; n: number }) {
  const tr = useT();
  const num = useNum();
  const [owner = "", name = ""] = c.full_name.split("/");
  return (
    <li className="row-tap grid grid-cols-1 gap-1 border-b border-border px-3 py-2 last:border-b-0 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-3">
      <Link
        to="/calls/$n"
        params={{ n: String(n) }}
        className="row-above font-mono text-sm text-signal underline decoration-border underline-offset-4"
      >
        #{n}
      </Link>
      <div className="min-w-0">
        <Link
          to="/repo/$owner/$name"
          params={{ owner, name }}
          className="row-link block truncate font-mono text-sm hover:text-signal"
        >
          {c.full_name}
        </Link>
        <p className="label-mono text-muted-foreground">
          {day(c.called_at)}
          {" · "}
          {tr("Stars at call")} {num(c.stars_at_call)}
          {" · "}
          {tr("+{pct}% by day 7", { pct: HIT_7D * 100 })}
        </p>
      </div>
      <div className="text-sm text-foreground">
        <Outcome
          at={c.stars_at_call}
          later={c.stars_7d}
          checkedAt={c.checked_7d_at ?? null}
          needed={HIT_7D}
          calledAt={c.called_at}
          afterDays={7}
        />
      </div>
    </li>
  );
}

/** Presentational Called it block: hit rate, latest rows, and the track-record links. */
export function CalledItView({
  record,
  warmupOver,
  firstCall,
  calls,
  error = false,
  loading = false,
}: {
  record: HitRecord;
  warmupOver: boolean;
  firstCall: string | null;
  calls: CallRow[] | null;
  error?: boolean;
  loading?: boolean;
}) {
  const tr = useT();
  const num = useNum();
  const rows = calls ? latestCalled(calls) : [];
  return (
    <div className="mt-6 min-w-0">
      <p className="label-mono text-muted-foreground">{tr("Called it")}</p>
      <div className="mt-2 border-l-2 border-signal px-3 py-1">
        <p className="label-mono text-muted-foreground">{tr("Called it hit rate")}</p>
        {record.calls === 0 ? (
          <p className="mt-1 text-sm text-foreground/85">
            {warmupOver
              ? tr("Calls are open: no repo has crossed the line yet")
              : firstCall
                ? tr("First call possible {firstCall}", { firstCall })
                : tr("First call possible after 7 days of readings")}
          </p>
        ) : (
          <p className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <span>
              <span className="num text-base text-foreground">
                {rateText(record.hits7, record.checked7) ?? tr("Warming up")}
              </span>{" "}
              <span className="text-muted-foreground">
                {tr("7-day · {checked7} checked", { checked7: num(record.checked7) })}
              </span>
            </span>
            <span>
              <span className="num text-base text-foreground">
                {rateText(record.hits30, record.checked30) ?? tr("Warming up")}
              </span>{" "}
              <span className="text-muted-foreground">
                {tr("30-day · {checked30} checked", { checked30: num(record.checked30) })}
              </span>
            </span>
            <span className="text-muted-foreground">
              {tr(record.calls === 1 ? "{n} call logged" : "{n} calls logged", {
                n: num(record.calls),
              })}
            </span>
          </p>
        )}
      </div>
      {error ? null : loading ? (
        <StateBox kind="loading" className="mt-3 p-3">
          {tr("Loading the latest Calls")}
        </StateBox>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {warmupOver
            ? tr("Calls are open: no repo has crossed the line yet")
            : firstCall
              ? tr("First call possible {firstCall}", { firstCall })
              : tr("First call possible after 7 days of readings")}
        </p>
      ) : (
        <ol className="card mt-3">
          {rows.map(({ c, n }) => (
            <CallLine key={c.id} c={c} n={n} />
          ))}
        </ol>
      )}
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <Link
          to="/calls"
          className="label-mono inline-flex min-h-8 items-center text-signal hover:text-foreground"
        >
          {tr("Track record →")}
        </Link>
        <Link
          to="/calls/method"
          className="label-mono inline-flex min-h-8 items-center text-muted-foreground underline underline-offset-4 hover:text-signal"
        >
          {tr("How calls work")}
        </Link>
        <DocsLink to="called-it">{tr("How calls and hit rates work")}</DocsLink>
      </p>
    </div>
  );
}

function CalledItLoader({
  record,
  warmupOver,
  firstCall,
}: {
  record: HitRecord;
  warmupOver: boolean;
  firstCall: string | null;
}) {
  const q = useQuery(callsQuery);
  return (
    <CalledItView
      record={record}
      warmupOver={warmupOver}
      firstCall={firstCall}
      calls={q.data?.calls ?? null}
      error={q.isError}
      loading={q.isPending}
    />
  );
}

/** Latest Calls, read only when this block is near the screen. */
export function LandingCalledIt(props: {
  record: HitRecord;
  warmupOver: boolean;
  firstCall: string | null;
}) {
  return (
    <LazyInView fallback={<div className="mt-6 min-h-[10rem]" aria-hidden="true" />}>
      <CalledItLoader {...props} />
    </LazyInView>
  );
}
