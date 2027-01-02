// The frame every Called it page shares: the header, the four track-record tiles and the tabs
// between /calls, /calls/board, /calls/called, /calls/results, /calls/finds, /calls/record, /calls/evidence and /calls/method. Each tab is its
// own page, so each part gets the whole screen instead of one long scroll.
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import { Breadcrumbs, DocsLink, PageHeader, Tile, TileGrid } from "@/components/kit";
import { NewTag } from "@/components/new-tag";
import { EdgeArrows } from "@/components/page-tabs";
import { revealTab, STRIP_SNAP } from "@/lib/tab-strip";
import { fadeClass, useScrollEdges } from "@/lib/use-edge-fade";
import { cn } from "@/lib/utils";
import { DAY, day, type CallRow } from "@/components/call-receipt";
import { GradeCountdown } from "@/components/grade-countdown";
import {
  HIT_30D,
  HIT_7D,
  WARMUP_DAYS,
  callOutcome,
  untilWarm,
  MIN_RATE_CALLS,
  rateText,
} from "@/lib/early";

import { useT, useNum, useI18n } from "@/i18n";

export type CallsTab =
  "calls" | "board" | "called" | "results" | "finds" | "record" | "evidence" | "method";

export type CallsData = {
  calls: unknown[];
  scored: number;
  since?: string | null;
  nearest?: { early_days: number }[];
};

const TABS = [
  ["calls", "/calls", "The calls"],
  ["board", "/calls/board", "Call board"],
  ["called", "/calls/called", "Already called"],
  ["results", "/calls/results", "Results"],
  ["finds", "/calls/finds", "Sweep finds"],
  ["record", "/calls/record", "Tamper-proof record"],
  ["evidence", "/calls/evidence", "Early evidence"],
  ["method", "/calls/method", "How it works"],
] as const;

export function CallsShell({
  data,
  tab,
  children,
}: {
  data: CallsData;
  tab: CallsTab;
  children: ReactNode;
}) {
  const num = useNum();
  const tr = useT();
  const { tag } = useI18n();
  const strip = useRef<HTMLUListElement>(null);
  // On narrow screens the tab strip scrolls sideways: bring the open tab into view.
  useEffect(() => {
    const ul = strip.current;
    // Select by our own marker: the router also sets aria-current on the parent /calls link.
    const on = ul?.querySelector<HTMLElement>("[data-open-tab]");
    if (!ul || !on) return;
    revealTab(ul, on);
  }, [tab]);
  const edges = useScrollEdges(strip, tab);
  const fade = fadeClass(edges);
  const calls = data.calls as CallRow[];
  const rate = (pick: (c: CallRow) => "hit" | "miss" | "pending") => {
    const done = calls.map(pick).filter((r) => r !== "pending");
    return done.length === 0
      ? null
      : {
          text: rateText(done.filter((r) => r === "hit").length, done.length, tr)!,
          n: done.length,
        };
  };
  const rateHint = (r: { n: number } | null, none: string) =>
    r === null
      ? none
      : r.n < MIN_RATE_CALLS
        ? r.n === 1
          ? tr("1 call graded: too few to judge yet")
          : tr("{n} calls graded: too few to judge yet", { n: r.n })
        : tr("Of {n} checked calls", { n: r.n });
  const rate7 = rate((c) =>
    callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null),
  );
  const rate30 = rate((c) =>
    callOutcome(c.stars_at_call, c.stars_30d, HIT_30D, c.checked_30d_at ?? null),
  );
  const firstAt = data.since ? new Date(data.since).getTime() + WARMUP_DAYS * DAY : null;
  const firstPossible = firstAt !== null && firstAt > Date.now() ? day(firstAt, tag) : null;
  const next = data.nearest?.[0];
  // The soonest grade still to come: a call's 7-day or 30-day reading that hasn't landed yet.
  const nextDue = calls
    .flatMap((c) => {
      const t = new Date(c.called_at).getTime();
      return [
        c.stars_7d === null && !c.checked_7d_at ? t + 7 * DAY : null,
        c.stars_30d === null && !c.checked_30d_at ? t + 30 * DAY : null,
      ];
    })
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b)[0];
  const current = TABS.find(([id]) => id === tab);

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-10 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            {tab === "calls" ? (
              <span>{tr("Called it")}</span>
            ) : (
              <Link to="/calls">{tr("Called it")}</Link>
            )}
            {tab !== "calls" && current ? <span>{tr(current[2])}</span> : null}
          </Breadcrumbs>
        }
        label={tr("Track record")}
        title={tr("Called it")}
        compact={tab !== "calls"}
        intro={
          tab !== "calls"
            ? undefined
            : tr(
                "Every time a repo's Early Signal crosses the line, Omnivarus logs a dated call here and records what happened 7 and 30 days later. Hits and misses both stay on the page.",
              )
        }
      />
      {/* Subpages carry their own docs link under their heading, so phones skip this one. */}
      <div
        className={cn(
          "mt-4 flex-wrap items-center gap-x-4 gap-y-2",
          tab === "calls" ? "flex" : "hidden sm:flex",
        )}
      >
        <DocsLink to="called-it">
          {tr("How calls and hit rates work / what they don't prove")}
        </DocsLink>
      </div>

      {tab === "calls" ? (
        <TileGrid className="mt-10 grid-cols-2 md:grid-cols-4">
          <Tile
            label={tr("Calls made")}
            info="call"
            value={calls.length}
            pending={calls.length === 0}
            hint={
              calls.length > 0
                ? tr("{n} repos past warm-up", { n: num(data.scored) })
                : firstPossible
                  ? tr("First possible {firstPossible}", { firstPossible })
                  : next
                    ? untilWarm(next.early_days).unit === "h"
                      ? tr("Closest qualifies in about {n} h", { n: untilWarm(next.early_days).n })
                      : tr("Closest qualifies in about {n} days", {
                          n: untilWarm(next.early_days).n,
                        })
                    : tr("Waiting for a repo to cross the line")
            }
          />
          <Tile
            label={tr("7-day hit rate")}
            info="hitRate"
            value={rate7 ? rate7.text : null}
            pending={!rate7}
            hint={rateHint(rate7, tr("Needs calls 7 days old"))}
            tone="signal"
          />
          <Tile
            label={tr("30-day hit rate")}
            info="hitRate"
            value={rate30 ? rate30.text : null}
            pending={!rate30}
            hint={rateHint(rate30, tr("Needs calls 30 days old"))}
            tone="signal"
          />
          <Tile
            label={tr("Next result")}
            value={
              nextDue ? (
                <>
                  {day(nextDue, tag)}
                  {nextDue > Date.now() ? <GradeCountdown due={nextDue} /> : null}
                </>
              ) : null
            }
            pending={!nextDue}
            hint={
              // The countdown above already says how long is left, so the hint gives the mark's
              // time instead of a second, differently rounded day count.
              nextDue
                ? nextDue > Date.now()
                  ? tr("Mark at {time} UTC", {
                      time: new Date(nextDue).toISOString().slice(11, 16),
                    })
                  : tr("At the next reading")
                : tr("Comes 7 days after the first call")
            }
          />
        </TileGrid>
      ) : null}

      <nav
        aria-label={tr("Called it pages")}
        className={`sticky top-(--header-h) z-30 -mx-4 ${tab === "calls" ? "mt-10" : "mt-4 sm:mt-6"} border-y border-border bg-background/95 px-4 backdrop-blur-md sm:-mx-6 sm:px-6`}
      >
        <div className="relative">
          <ul
            ref={strip}
            className={cn(
              "relative flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]",
              STRIP_SNAP,
              fade,
            )}
          >
            {TABS.map(([id, to, label]) => (
              <li key={id} className="shrink-0 snap-start">
                <Link
                  to={to}
                  aria-current={id === tab ? "page" : undefined}
                  activeOptions={{ exact: true }}
                  data-open-tab={id === tab ? "" : undefined}
                  className={
                    id === tab
                      ? "label-mono inline-flex min-h-11 items-center px-3 text-foreground shadow-[inset_0_-2px_0_var(--signal)] md:min-h-9"
                      : "label-mono inline-flex min-h-11 items-center px-3 text-muted-foreground hover:text-signal md:min-h-9"
                  }
                >
                  {tr(label)}
                  <NewTag path={to} className="ml-1.5" />
                </Link>
              </li>
            ))}
          </ul>
          <EdgeArrows edges={edges} />
        </div>
      </nav>

      <div className={tab === "calls" ? "mt-10" : "mt-6 sm:mt-10"}>{children}</div>
    </div>
  );
}

/** One "next stop" card on the Calls overview, linking to a tab. */
export function CallsNextCard({
  to,
  label,
  title,
  text,
}: {
  to:
    | "/calls/board"
    | "/calls/called"
    | "/calls/results"
    | "/calls/finds"
    | "/calls/record"
    | "/calls/method";
  label: string;
  title: string;
  text: string;
}) {
  return (
    <li>
      <Link to={to} className="card group h-full min-h-32">
        <span className="card-tab">{label}</span>
        <span className="display-sm mt-3 px-5 uppercase group-hover:text-signal">
          {title}&nbsp;→
        </span>
        <span className="mt-2 px-5 pb-5 text-sm text-muted-foreground">{text}</span>
      </Link>
    </li>
  );
}
