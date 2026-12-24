import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Check, CircleHelp, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import {
  daysOld,
  isStale,
  scorecardBand,
  supplyChecks,
  viewerUrl,
  type CheckView,
} from "@/lib/scorecard";
import { getScorecard } from "@/lib/scorecard.functions";
import { BASIC_SOURCE, type BasicCheck } from "@/lib/basic-checks";

import { msg, useT } from "@/i18n";
const ICON = { pass: Check, partial: Minus, fail: X, unknown: CircleHelp } as const;
const WORD = {
  pass: msg("Pass"),
  partial: msg("Partial"),
  fail: msg("Not met"),
  unknown: msg("Not decided"),
} as const;

function Row({ c }: { c: CheckView }) {
  const tr = useT();
  const Icon = ICON[c.state];
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 bg-background p-3">
      <Icon
        className={`mt-0.5 size-4 ${c.state === "pass" ? "text-signal" : c.state === "fail" ? "text-warn" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="label-mono text-foreground">{tr(c.label)}</span>
          <span className="label-mono text-muted-foreground">
            {tr(WORD[c.state])}
            {c.score !== null ? ` · ${c.score}/10` : ""}
          </span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{tr(c.what)}</span>
      </span>
    </li>
  );
}

/** Dossier panel: OpenSSF Scorecard supply-chain checks, read live, never stored or scored. */
/** Plain facts shown when Scorecard has no reading, labelled with where they come from. */
function BasicChecks({ checks }: { checks: BasicCheck[] }) {
  const tr = useT();
  const icon = { found: Check, none: Minus, unknown: CircleHelp } as const;
  return (
    <div>
      <p className="label-mono text-muted-foreground">
        {tr("Basic checks instead")} · {tr(BASIC_SOURCE)}
      </p>
      <ul className="mt-2 divide-y divide-border border border-border">
        {checks.map((c) => {
          const Icon = icon[c.state];
          return (
            <li
              key={c.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-background p-3"
            >
              <span className="label-mono flex items-center gap-2 text-foreground">
                <Icon
                  className={`size-4 ${c.state === "found" ? "text-signal" : "text-muted-foreground"}`}
                  aria-hidden="true"
                />
                {tr(c.label)}
              </span>
              <span className="label-mono text-muted-foreground">
                {c.id === "push" && c.state !== "unknown"
                  ? tr("{date}d ago", { date: c.value })
                  : tr(c.value)}
              </span>
            </li>
          );
        })}
      </ul>
      <NoEvidenceNote>
        {tr(
          "Read by Omnivarus from the repo's files and GitHub's metadata, not by Scorecard, and not a grade. No evidence found is not a vulnerability finding.",
        )}
      </NoEvidenceNote>
    </div>
  );
}

export function SupplyChainPanel({
  owner,
  name,
  basic,
}: {
  owner: string;
  name: string;
  /** Shown only when Scorecard has no reading for this repo. */
  basic?: BasicCheck[] | undefined;
}) {
  const tr = useT();
  const full = `${owner}/${name}`;
  const { data, isPending, refetch } = useQuery({
    queryKey: ["scorecard", full.toLowerCase()],
    queryFn: () => getScorecard({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  return (
    <Panel
      title={tr("Supply chain · OpenSSF Scorecard")}
      info="scorecard"
      docs="supply-chain"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Grades by OpenSSF Scorecard, read live from its free public API. Shown beside Omnivarus's numbers; they never change momentum, Early Signal, Called it or Q-Day scores. Not a security audit.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading OpenSSF Scorecard…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't reach OpenSSF Scorecard just now.")}
        </StateBox>
      ) : data.status === "not-scanned" ? (
        <div className="space-y-3">
          <StateBox>{tr("Not in OpenSSF Scorecard's weekly scan yet.")}</StateBox>
          <p className="text-sm text-muted-foreground">
            {tr(
              "Scorecard scans about a million widely used projects each week, so many new or small repos have no reading. No reading is not a bad grade. Owners can add the Scorecard GitHub Action to get one.",
            )}
          </p>
          {basic && basic.length > 0 ? <BasicChecks checks={basic} /> : null}
        </div>
      ) : (
        <>
          <TileGrid className="grid-cols-2">
            <Tile
              label={tr("Scorecard · {score}", { score: scorecardBand(data.score) })}
              value={`${data.score.toFixed(1)}/10`}
            />
            <Tile
              label={tr("Scanned {date}", { date: data.date })}
              value={tr("{date}d ago", { date: daysOld(data.date) })}
            />
          </TileGrid>
          {data.filedUnder ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {tr("Scorecard reading filed under the previous name")}{" "}
              <span className="font-mono text-foreground">{data.filedUnder}</span>
              {tr(". GitHub confirms it is the same repository.")}
            </p>
          ) : null}
          {isStale(data.date) ? (
            <p className="label-mono mt-3 text-warn">
              {tr("Older than 30 days: the repo may have changed since.")}
            </p>
          ) : null}
          <ul className="mt-4 divide-y divide-border border border-border">
            {supplyChecks(data).map((c) => (
              <Row key={c.name} c={c} />
            ))}
          </ul>
          {supplyChecks(data).some((c) => c.state === "fail") ? (
            <NoEvidenceNote>
              {tr(
                "Not met means Scorecard's automated check didn't find the practice in public repo settings and files. It is not a vulnerability finding.",
              )}
            </NoEvidenceNote>
          ) : null}
          <a
            href={viewerUrl(data.filedUnder ?? full)}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost mt-4 gap-2"
          >
            {tr("Full Scorecard report")} <ArrowUpRight className="size-3.5" />
          </a>
        </>
      )}
    </Panel>
  );
}
