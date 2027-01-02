// One row of the home "Next up on the Call board": the board's own row, with the Early Signal score
// as the big number it is ranked by, momentum small and labelled, and the same score and confidence
// gaps the board shows. Display only: nothing here feeds a score, label, grade or Call.
import { Link } from "@tanstack/react-router";

import { AdultTag } from "@/components/adult-gate";
import { StatusTag } from "@/components/call-board";
import { Count } from "@/components/count";
import { Momentum, OursTag, RepoHover, SectorChip, Spark } from "@/components/repo-bits";
import { boardStatus } from "@/lib/early";
import type { CallTag } from "@/lib/landing-top";
import type { RepoLike } from "@/lib/radar.queries";
import { classifySignal } from "@/lib/signals";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

const CALL_TONE = {
  open: "border-foreground/40 text-foreground",
  hit: "border-signal text-signal",
  miss: "border-destructive text-destructive",
} as const;

export function CallTagLink({ call }: { call: CallTag }) {
  const tr = useT();
  return (
    <Link
      to="/calls/$n"
      params={{ n: String(call.n) }}
      className={cn("tag row-above hover:brightness-125", CALL_TONE[call.state])}
    >
      {callLabel(tr, call)}
    </Link>
  );
}

/** "Call #9 · Open" as one phrase, so "Open" is translated as a state, never as the verb. */
export const callLabel = (tr: ReturnType<typeof useT>, call: CallTag) =>
  call.state === "open"
    ? tr("Call #{n} · Open", { n: call.n })
    : call.state === "hit"
      ? tr("Call #{n} · Hit", { n: call.n })
      : tr("Call #{n} · Miss", { n: call.n });

export function EarlyTopRow({ repo, rank }: { repo: RepoLike; rank: number }) {
  const tr = useT();
  // Rows come from the Call board, which already leaves out repos called in the last 30 days.
  const status = boardStatus(repo, null, 0);
  const hot = classifySignal(repo) === "BREAKOUT";
  return (
    <div
      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 min-[26rem]:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
      data-testid="early-top-row"
    >
      <span className="num-display w-7 text-lg text-muted-foreground">
        {String(rank).padStart(2, "0")}
      </span>
      <RepoHover repo={repo}>
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          className="group min-w-0"
        >
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {repo.avatar_url ? (
              <img
                src={`${repo.avatar_url}&s=48`}
                alt=""
                width={20}
                height={20}
                loading="lazy"
                className="avatar size-5 shrink-0"
              />
            ) : null}
            <span className="break-all font-mono text-sm group-hover:text-signal">
              <span className="text-muted-foreground max-sm:sr-only">{repo.owner}/</span>
              {repo.name}
            </span>
            <OursTag owner={repo.owner} name={repo.name} />
            <AdultTag repo={repo} />
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <SectorChip sector={repo.sector} />
            <span className="label-mono text-muted-foreground">
              ★ <Count n={repo.stars} />
            </span>
            <span className="label-mono text-muted-foreground">
              {tr("Momentum")} <Momentum repo={repo} className="text-foreground" />
            </span>
          </span>
        </Link>
      </RepoHover>
      <span className="hidden min-[26rem]:block">
        <Spark points={repo.spark} hot={hot} />
      </span>
      <span className="flex flex-col items-end gap-1 text-right">
        <span className="flex items-baseline gap-1.5">
          <span className="label-mono text-muted-foreground max-sm:sr-only">
            {tr("Early Signal")}
          </span>
          <span className="num-display text-2xl text-signal">{repo.early_score ?? "—"}</span>
        </span>
        <StatusTag s={status} />
      </span>
    </div>
  );
}
