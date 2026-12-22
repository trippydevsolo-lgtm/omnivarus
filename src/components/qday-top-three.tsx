import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";

import { PodiumControls } from "@/components/top-three";
import { PODIUM_TRACK, podiumItemClass, usePodiumSlider } from "@/hooks/use-podium-slider";
import {
  CURVE_WATCH_LABEL,
  EVIDENCE_LABEL,
  type CurveWatch,
  type EvidenceLevel,
} from "@/lib/evidence";
import { pqGrade } from "@/lib/pq";
import { boardTopQuery } from "@/lib/pq.queries";
import { KIND_LABEL, type QKind } from "@/lib/qday";
import { cn } from "@/lib/utils";

import { useT, useTimeAgo } from "@/i18n";

export type QdayTopRow = {
  repo: string;
  language: string;
  kind: QKind;
  score: number | null;
  scannedAt: string | null;
  mlkem: boolean;
  mldsa: boolean;
  evidence: EvidenceLevel | null;
  curve: CurveWatch;
};

function QdayCard({ row, rank, now }: { row: QdayTopRow; rank: number; now: number | null }) {
  const tr = useT();
  const ago = useTimeAgo();
  const first = rank === 1;
  const id = `qday3-${rank}`;
  const [owner, name] = row.repo.split("/");
  const standards = [row.mlkem ? "ML-KEM" : null, row.mldsa ? "ML-DSA" : null]
    .filter(Boolean)
    .join(" + ");
  return (
    <article
      aria-labelledby={id}
      className={cn(
        "top3-card relative flex h-full min-w-0 flex-col border bg-background/95 px-5 pb-5 pt-5 text-center backdrop-blur-sm",
        first ? "top3-first border-signal lg:pt-8 lg:pb-7" : "border-signal/45",
      )}
    >
      {first ? <span className="top3-crown" aria-hidden="true" /> : null}
      <div className="flex items-center justify-between gap-2">
        <span className="num border border-border bg-foreground/5 px-2 py-0.5 text-sm font-bold">
          <span className="sr-only">{tr("Rank")} </span>#{rank}
        </span>
        <span className="label-mono text-muted-foreground">
          {row.language} · {KIND_LABEL[row.kind]}
        </span>
      </div>

      <h3 id={id} className="mt-4 min-w-0 font-mono text-lg lg:text-base xl:text-lg">
        <Link to="/scanner" search={{ repo: row.repo }} className="hover:text-signal">
          <span className="text-muted-foreground">{owner}/</span>
          <span className="break-all font-bold">{name}</span>
        </Link>
      </h3>

      <p className="mt-4">
        <span className="num text-6xl font-black text-signal">{row.score ?? "—"}</span>
        <span className="num text-lg text-muted-foreground">/100</span>
      </p>
      <p className="label-mono mt-1 text-foreground">{pqGrade(row.score)}</p>

      <dl className="mt-4 grid grid-cols-2 border-y border-border py-2.5">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("New standards")}</dt>
          <dd className="mt-0.5 text-sm text-signal">{standards || tr("None found")}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Evidence")}</dt>
          <dd className="mt-0.5 text-sm">
            {row.evidence && row.evidence !== "none" ? EVIDENCE_LABEL[row.evidence] : "—"}
          </dd>
        </div>
      </dl>

      <p className="label-mono mt-3 min-h-5 text-warn">
        {row.curve ? CURVE_WATCH_LABEL[row.curve] : ""}
      </p>
      <p className="label-mono mt-1 text-muted-foreground" suppressHydrationWarning>
        {row.scannedAt && now ? tr("Scanned {when}", { when: ago(row.scannedAt, now) }) : ""}
      </p>

      <Link
        to="/scanner"
        search={{ repo: row.repo }}
        aria-label={tr("Open scan for {full}", { full: row.repo })}
        className={cn(
          "mt-4 inline-flex min-h-11 items-center justify-center gap-2 border border-signal font-display text-sm font-bold uppercase",
          first ? "bg-signal text-primary-foreground" : "text-signal hover:bg-signal/10",
        )}
      >
        {tr("Open scan")} <ArrowUpRight className="size-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

/** The podium and its controls; split out so tests can render it without a query. */
export function QdayPodium({ rows }: { rows: QdayTopRow[] }) {
  const tr = useT();
  const list = rows.slice(0, 3);
  const slider = usePodiumSlider(list.length);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  if (list.length === 0) return null;
  return (
    <div
      role="group"
      aria-labelledby="qday3-title"
      aria-roledescription={tr("carousel")}
      className="relative mx-auto mt-6 max-w-6xl lg:mt-14"
    >
      <ol ref={slider.track} className={PODIUM_TRACK}>
        {list.map((row, i) => (
          <li
            key={row.repo}
            data-i={i}
            aria-label={tr("{n} of {total}", { n: i + 1, total: list.length })}
            className={podiumItemClass(i)}
          >
            <QdayCard row={row} rank={i + 1} now={now} />
          </li>
        ))}
      </ol>
      <div className="top3-plinth hidden lg:block" aria-hidden="true" />
      <PodiumControls
        slider={slider}
        keys={list.map((r) => r.repo)}
        prevLabel={tr("Previous library")}
        nextLabel={tr("Next library")}
      />
    </div>
  );
}

/**
 * Q-Day top 3 on the home page, inside chapter 06. Loads only when it scrolls near (see
 * LazyInView in the caller), from a cached read of the leaderboard's top three scored rows.
 * A first-pass reading, not an audit: the evidence step sits on every card.
 */
export function QdayTopThree() {
  const tr = useT();
  const { data, isPending } = useQuery(boardTopQuery);
  if (!isPending && (!data || data.length === 0)) return null;
  return (
    <div className="mt-16 border-t border-border pt-12">
      <p className="label-mono text-center text-signal">
        {tr("First-pass readings · not a security audit")}
      </p>
      <h3
        id="qday3-title"
        className="mt-2 text-center font-display text-3xl font-black uppercase leading-[0.95] sm:text-5xl"
      >
        {tr("Q-Day top 3")}
      </h3>
      <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-muted-foreground">
        {tr(
          "The most ready libraries on the Q-Day leaderboard. Mentioned means the new standards appear in the code; Implemented means it depends on a post-quantum library.",
        )}
      </p>
      {isPending ? (
        <div className="mx-auto mt-14 min-h-[30rem] max-w-6xl" aria-hidden="true" />
      ) : (
        <QdayPodium rows={data ?? []} />
      )}
      <p className="mt-8 text-center">
        <Link
          to="/qday/leaderboard"
          className="label-mono inline-flex min-h-11 items-center gap-2 text-signal hover:text-foreground"
        >
          {tr("View full leaderboard")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </p>
    </div>
  );
}
