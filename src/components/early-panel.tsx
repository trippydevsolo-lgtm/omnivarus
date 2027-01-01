// The Early Signal block on a dossier: score (or warming-up state), direction, confidence and the evidence behind it.
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import { DocsLink, InfoTip, Panel, StateBox } from "@/components/kit";
import { PARTS, WARMUP_DAYS, YOUNG_DAYS, earlyView, type Facts, type Parts } from "@/lib/early";
import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
const DIRECTION = {
  rising: { icon: ArrowUpRight, text: msg("Rising since yesterday") },
  falling: { icon: ArrowDownRight, text: msg("Falling since yesterday") },
  steady: { icon: ArrowRight, text: msg("Steady since yesterday") },
  new: { icon: null, text: msg("First scored reading") },
} as const;

export function EarlyPanel({
  repo,
  parts,
  facts = null,
  ageDays = null,
}: {
  repo: {
    early_score: number | null;
    early_prev: number | null;
    early_days: number;
    early_conf: number | null;
  };
  parts: Parts | null;
  /** Stored facts of the latest reading; youngMedian7 is set when it was scored as a young repo. */
  facts?: Facts | null;
  /** Days since the repo was created on GitHub. */
  ageDays?: number | null;
}) {
  const tr = useT();
  const view = earlyView(repo);
  const d = view.state === "ready" ? DIRECTION[view.direction] : null;
  return (
    <Panel
      title={tr("Early Signal")}
      info="early"
      note={tr(
        "A signal, not advice. Signals without evidence are left out of the score, not counted as zero.",
      )}
    >
      {view.state === "warming" ? (
        <StateBox kind="warming">
          {tr("Warming up — day")} {view.day + 1}{" "}
          {tr(
            "of {WARMUP_DAYS}. The score appears once Omnivarus has a week of readings for this repo.",
            { WARMUP_DAYS },
          )}
        </StateBox>
      ) : view.state === "thin" ? (
        <StateBox kind="warming">
          {tr(
            "Not enough evidence yet. Only {pct}% of the formula has readings for this repo, under the 50% minimum, so no score is shown.",
            { pct: Math.round(view.coverage * 100) },
          )}
        </StateBox>
      ) : (
        <div className="card">
          {/* The band sits in the notched tab; green marks Strong without a glow, which the card
              system keeps for hover and focus. */}
          <p className="card-tab" data-tone={view.band === "Strong" ? "signal" : undefined}>
            {view.band}
          </p>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-6 p-5">
            <p
              className={cn(
                "num-display text-5xl leading-none min-[360px]:text-6xl",
                view.band === "Strong" ? "text-signal" : "text-foreground",
              )}
            >
              {view.score}
              <span className="text-xl text-muted-foreground">/100</span>
            </p>
            <div className="min-w-0">
              <p className="label-mono flex items-center gap-1.5 text-foreground/85">
                {d?.icon ? <d.icon className="size-3.5 shrink-0" aria-hidden="true" /> : null}
                {d ? tr(d.text) : null}
              </p>
              <p className="label-mono mt-1 flex items-center gap-1 text-muted-foreground">
                {tr("Confidence {confidence}", { confidence: view.confidence })}%{" "}
                <InfoTip term="confidence" className="-my-1" />
              </p>
            </div>
          </div>
        </div>
      )}
      {facts?.youngMedian7 != null ? (
        <p className="mt-4 border-l-2 border-signal pl-3 text-sm text-muted-foreground">
          <span className="label-mono mr-2 text-foreground">{tr("Age group")}</span>
          {tr(
            "Compared with repos under {days} days old. Star and fork growth only count for how far they beat a typical young repo, which grew {pct}% in its last 7 days.",
            { days: YOUNG_DAYS, pct: Math.round(facts.youngMedian7 * 100) },
          )}
        </p>
      ) : ageDays !== null && ageDays < YOUNG_DAYS ? (
        <p className="mt-4 border-l-2 border-border pl-3 text-sm text-muted-foreground">
          <span className="label-mono mr-2">{tr("Age group")}</span>
          {tr(
            "This repo is under {days} days old, so its growth is compared with other young repos once enough of them have readings.",
            { days: YOUNG_DAYS },
          )}
        </p>
      ) : null}
      <p className="label-mono mt-5 text-muted-foreground">
        {view.state !== "ready" ? tr("Evidence so far") : tr("What the score is made of")}
      </p>
      <ul className="card block mt-2 divide-y divide-border">
        {PARTS.map((p) => {
          const v = parts ? parts[p.key] : null;
          return (
            <li
              key={p.key}
              className="grid grid-cols-[minmax(0,1fr)_5rem_4.5rem] items-center gap-3 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_8rem_4.5rem]"
            >
              <span className="min-w-0 text-sm">
                {tr(p.label)} <span className="label-mono text-muted-foreground">· {p.weight}</span>
              </span>
              <span className="track h-2" aria-hidden="true">
                {v !== null ? (
                  <span
                    className="block h-full bg-signal"
                    style={{ width: `${Math.round(v * 100)}%` }}
                  />
                ) : null}
              </span>
              <span
                className={cn(
                  "text-right font-mono text-xs tabular-nums",
                  v === null && "text-muted-foreground",
                )}
              >
                {v === null ? tr("No data yet") : `${Math.round(v * 100)}%`}
              </span>
            </li>
          );
        })}
      </ul>
      <DocsLink to="early-signal" className="mt-3" />
    </Panel>
  );
}
