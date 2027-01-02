// The home hero's product window: real, live Omnivarus views behind tabs, with the radar's live
// numbers in its status bar. Replaces the separate live-feed rail (1 Jan 2027 landing V3 pass).
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { Count } from "@/components/count";
import { HeroDossier } from "@/components/hero-dossier";
import { StateBox, Tile, TileGrid } from "@/components/kit";
import type { HitRecord } from "@/components/landing-called";
import { RepoLine } from "@/components/repo-bits";
import { rateText } from "@/lib/early";
import { buildersQuery, type RepoRow } from "@/lib/radar.queries";

import { msg, useI18n, useNum, useT } from "@/i18n";
import { LOCALES } from "@/i18n/locales";

const round1 = (n: number) => Math.round(n * 10) / 10;

const TABS = [
  { id: "dossier", label: msg("Dossier") },
  { id: "movers", label: msg("Movers") },
  { id: "builders", label: msg("Builders") },
  { id: "calls", label: msg("Calls") },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function HeroWindow({
  leader,
  top,
  record,
  callsNote,
  stats,
}: {
  leader: RepoRow | undefined;
  top: RepoRow[];
  record: HitRecord;
  callsNote: string;
  stats: ReactNode;
}) {
  const tr = useT();
  const num = useNum();
  const { locale } = useI18n();
  const rtl = LOCALES.find((l) => l.code === locale)?.dir === "rtl";
  const base = useId();
  const [tab, setTab] = useState<TabId>("dossier");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Builders are read only when their tab is opened, so the home page loads nothing extra.
  const builders = useQuery({ ...buildersQuery, enabled: tab === "builders" });
  const path =
    tab === "dossier" && leader
      ? `omnivarus.dev/repo/${leader.owner}/${leader.name}`
      : tab === "calls"
        ? "omnivarus.dev/calls"
        : tab === "builders"
          ? "omnivarus.dev/authors?tab=rising"
          : "omnivarus.dev/screener";

  // Arrow keys move between tabs (mirrored in right-to-left pages), Home and End jump to the ends.
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = rtl ? "ArrowLeft" : "ArrowRight";
    const prev = rtl ? "ArrowRight" : "ArrowLeft";
    let to: number | null = null;
    if (e.key === next) to = (i + 1) % TABS.length;
    else if (e.key === prev) to = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = TABS.length - 1;
    if (to === null) return;
    e.preventDefault();
    setTab(TABS[to]!.id);
    refs.current[to]?.focus();
  };

  return (
    <div className="card min-w-0">
      <div className="flex min-h-10 items-center gap-3 border-b border-border px-4">
        <span className="flex shrink-0 gap-1.5" aria-hidden="true">
          <span className="size-2 bg-foreground/25" />
          <span className="size-2 bg-foreground/25" />
          <span className="size-2 bg-signal" />
        </span>
        <span
          className="label-mono min-w-0 truncate text-muted-foreground"
          dir="ltr"
          aria-hidden="true"
        >
          {path}
        </span>
      </div>
      <div
        role="tablist"
        aria-label={tr("Live feed")}
        className="flex overflow-x-auto border-b border-border px-2 [scrollbar-width:none]"
      >
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-${t.id}-tab`}
            aria-controls={`${base}-${t.id}`}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={`label-mono inline-flex min-h-11 shrink-0 items-center px-3 hover:text-foreground ${tab === t.id ? "is-on" : "text-muted-foreground"}`}
          >
            {tr(t.label)}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${base}-${tab}`}
        aria-labelledby={`${base}-${tab}-tab`}
        className="min-h-[24rem]"
      >
        {tab === "dossier" ? (
          leader ? (
            <HeroDossier repo={leader} variant="window" />
          ) : (
            <StateBox kind="warming" className="m-4">
              {tr("First sweep in progress — the loudest blip appears here within a minute.")}
            </StateBox>
          )
        ) : tab === "movers" ? (
          <div className="p-2 sm:p-3">
            <p className="label-mono px-2 pb-2 pt-1 text-muted-foreground">
              {tr("Top movers · momentum")}
            </p>
            {top.length === 0 ? (
              <StateBox kind="warming">
                {tr("First sweep in progress — contacts appear within a minute.")}
              </StateBox>
            ) : (
              <div className="well">
                {top.slice(0, 6).map((r, i) => (
                  <RepoLine key={r.id} repo={r} rank={i + 1} />
                ))}
              </div>
            )}
            <Link
              to="/screener"
              className="label-mono mt-2 inline-flex min-h-11 items-center px-2 text-signal hover:text-foreground"
            >
              {tr("View full screener")}
            </Link>
          </div>
        ) : tab === "builders" ? (
          <div className="p-2 sm:p-3">
            <p className="label-mono px-2 pb-2 pt-1 text-muted-foreground">
              {tr("Rising builders")}
            </p>
            {builders.isPending ? (
              <StateBox kind="loading">{tr("Loading…")}</StateBox>
            ) : builders.isError ? (
              <StateBox kind="error" onRetry={() => void builders.refetch()}>
                {tr("Couldn't load builders.")}
              </StateBox>
            ) : builders.data.rising.length === 0 ? (
              <StateBox>
                {tr("No builder's newest repo is outrunning their own history right now.")}
              </StateBox>
            ) : (
              <ul className="well">
                {builders.data.rising.slice(0, 6).map((r, i) => (
                  <li
                    key={r.owner}
                    className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-3 py-2 last:border-b-0"
                  >
                    <span className="num label-mono text-muted-foreground">{i + 1}</span>
                    <span className="min-w-0">
                      <Link
                        to="/author/$login"
                        params={{ login: r.owner }}
                        className="block truncate font-mono text-sm hover:text-signal"
                      >
                        {r.owner}
                      </Link>
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner: r.owner, name: r.name }}
                        className="block truncate text-xs text-muted-foreground hover:text-signal"
                      >
                        {tr("Newest: {name}", { name: r.name })}
                        {" · "}
                        <span className="num">
                          {tr("{rate} stars/day vs {usual} usual", {
                            rate: num(round1(r.rate)),
                            usual: num(round1(r.median)),
                          })}
                        </span>
                      </Link>
                    </span>
                    <span className="num-display text-lg text-signal">×{num(round1(r.ratio))}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/authors"
              search={{ tab: "rising" }}
              className="label-mono mt-2 inline-flex min-h-11 items-center px-2 text-signal hover:text-foreground"
            >
              {tr("See all rising builders")}
            </Link>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
            <p className="label-mono text-muted-foreground">{tr("Called it hit rate")}</p>
            {record.calls === 0 ? (
              <p className="mt-2 text-sm text-foreground/85">{callsNote}</p>
            ) : (
              <>
                <p className="num-display mt-2 text-5xl text-signal">
                  {rateText(record.hits7, record.checked7, tr) ?? tr("Warming up")}
                </p>
                <p className="label-mono mt-2 text-muted-foreground">
                  {tr("7-day · {checked7} checked", { checked7: num(record.checked7) })}
                  {" · "}
                  {tr(record.calls === 1 ? "{n} call logged" : "{n} calls logged", {
                    n: num(record.calls),
                  })}
                </p>
                <p className="label-mono mt-1 text-muted-foreground">
                  {tr("30-day · {checked30} checked", { checked30: num(record.checked30) })}
                  {record.checked30 > 0
                    ? ` · ${rateText(record.hits30, record.checked30, tr) ?? ""}`
                    : null}
                </p>
              </>
            )}
            <Link to="/calls" className="btn-line mt-6 gap-2">
              {tr("See the track record")}
            </Link>
          </div>
        )}
      </div>
      <div className="border-t border-border">{stats}</div>
    </div>
  );
}

/** The four live radar numbers, shown in the product window's status bar. */
export function HeroStats({
  repos,
  stars,
  sectors,
  measuredShare,
  empty,
}: {
  repos: number;
  stars: number;
  sectors: number;
  measuredShare: number;
  empty: boolean;
}) {
  const tr = useT();
  const num = useNum();
  return (
    <TileGrid className="grid-cols-2 bg-transparent sm:grid-cols-4">
      <Tile label={tr("Repos on the radar")} value={num(repos)} pending={empty} />
      <Tile label={tr("Stars monitored")} value={<Count n={stars} />} pending={empty} />
      <Tile label={tr("Signal sectors")} value={sectors} />
      <Tile
        label={tr("24h velocity measured")}
        info="measured"
        value={`${Math.round(measuredShare * 100)}%`}
        pending={measuredShare < 0.5}
        hint={measuredShare < 0.5 ? tr("Needs a full day of snapshots") : tr("Of tracked repos")}
      />
    </TileGrid>
  );
}
