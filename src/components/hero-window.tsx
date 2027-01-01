// The home hero's product window: real, live Omnivarus views behind tabs, with the radar's live
// numbers in its status bar. Replaces the separate live-feed rail (1 Jan 2027 landing V3 pass).
import { Link } from "@tanstack/react-router";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { Count } from "@/components/count";
import { HeroDossier } from "@/components/hero-dossier";
import { StateBox, Tile, TileGrid } from "@/components/kit";
import type { HitRecord } from "@/components/landing-called";
import { RepoLine } from "@/components/repo-bits";
import { rateText } from "@/lib/early";
import type { RepoRow } from "@/lib/radar.queries";
import { formatCompact } from "@/lib/signals";

import { msg, useI18n, useNum, useT } from "@/i18n";
import { LOCALES } from "@/i18n/locales";

const TABS = [
  { id: "dossier", label: msg("Dossier") },
  { id: "movers", label: msg("Movers") },
  { id: "launches", label: msg("Launches") },
  { id: "calls", label: msg("Calls") },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function HeroWindow({
  leader,
  top,
  fresh,
  record,
  callsNote,
  stats,
}: {
  leader: RepoRow | undefined;
  top: RepoRow[];
  fresh: RepoRow[];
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
  const path =
    tab === "dossier" && leader
      ? `omnivarus.dev/repo/${leader.owner}/${leader.name}`
      : tab === "calls"
        ? "omnivarus.dev/calls"
        : tab === "launches"
          ? "omnivarus.dev/screener?sort=new"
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
    <div className="panel min-w-0">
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
        ) : tab === "movers" || tab === "launches" ? (
          <div className="p-2 sm:p-3">
            <p className="label-mono px-2 pb-2 pt-1 text-muted-foreground">
              {tab === "movers" ? tr("Top movers · momentum") : tr("New launches · stars")}
            </p>
            {(tab === "movers" ? top.slice(0, 6) : fresh.slice(0, 6)).length === 0 ? (
              <StateBox kind="warming">
                {tr("First sweep in progress — contacts appear within a minute.")}
              </StateBox>
            ) : (
              <div className="well">
                {(tab === "movers" ? top.slice(0, 6) : fresh.slice(0, 6)).map((r, i) => (
                  <RepoLine
                    key={r.id}
                    repo={r}
                    rank={i + 1}
                    tag={
                      tab === "launches" ? (
                        <span className="label-mono text-muted-foreground">
                          ★ {formatCompact(r.stars)}
                        </span>
                      ) : undefined
                    }
                  />
                ))}
              </div>
            )}
            <Link
              to="/screener"
              search={tab === "launches" ? { sort: "repo_created_at" } : {}}
              className="label-mono mt-2 inline-flex min-h-11 items-center px-2 text-signal hover:text-foreground"
            >
              {tr("View full screener")}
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
                  {rateText(record.hits7, record.checked7) ?? tr("Warming up")}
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
                    ? ` · ${rateText(record.hits30, record.checked30) ?? ""}`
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
