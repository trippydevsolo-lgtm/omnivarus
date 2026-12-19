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

const ICON = { pass: Check, partial: Minus, fail: X, unknown: CircleHelp } as const;
const WORD = { pass: "Pass", partial: "Partial", fail: "Not met", unknown: "Not decided" } as const;

function Row({ c }: { c: CheckView }) {
  const Icon = ICON[c.state];
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 bg-background p-3">
      <Icon
        className={`mt-0.5 size-4 ${c.state === "pass" ? "text-signal" : c.state === "fail" ? "text-warn" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="label-mono text-foreground">{c.label}</span>
          <span className="label-mono text-muted-foreground">
            {WORD[c.state]}
            {c.score !== null ? ` · ${c.score}/10` : ""}
          </span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{c.what}</span>
      </span>
    </li>
  );
}

/** Dossier panel: OpenSSF Scorecard supply-chain checks, read live, never stored or scored. */
export function SupplyChainPanel({ owner, name }: { owner: string; name: string }) {
  const full = `${owner}/${name}`;
  const { data, isPending, refetch } = useQuery({
    queryKey: ["scorecard", full.toLowerCase()],
    queryFn: () => getScorecard({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  return (
    <Panel
      title="Supply chain · OpenSSF Scorecard"
      info="scorecard"
      docs="supply-chain"
      docsLabel="How this works / what it doesn't check"
      note="Grades by OpenSSF Scorecard, read live from its free public API. Shown beside Omnivarus's numbers; they never change momentum, Early Signal, Called it or Q-Day scores. Not a security audit."
    >
      {isPending ? (
        <StateBox kind="loading">Reading OpenSSF Scorecard…</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          Couldn't reach OpenSSF Scorecard just now.
        </StateBox>
      ) : data.status === "not-scanned" ? (
        <div className="space-y-3">
          <StateBox>Not in OpenSSF Scorecard's weekly scan yet.</StateBox>
          <p className="text-sm text-muted-foreground">
            Scorecard scans about a million widely used projects each week, so many new or small
            repos have no reading. No reading is not a bad grade. Owners can add the Scorecard
            GitHub Action to get one.
          </p>
        </div>
      ) : (
        <>
          <TileGrid className="grid-cols-2">
            <Tile
              label={`Scorecard · ${scorecardBand(data.score)}`}
              value={`${data.score.toFixed(1)}/10`}
            />
            <Tile label={`Scanned ${data.date}`} value={`${daysOld(data.date)}d ago`} />
          </TileGrid>
          {data.filedUnder ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Scorecard reading filed under the previous name{" "}
              <span className="font-mono text-foreground">{data.filedUnder}</span>. GitHub confirms
              it is the same repository.
            </p>
          ) : null}
          {isStale(data.date) ? (
            <p className="label-mono mt-3 text-warn">
              Older than 30 days: the repo may have changed since.
            </p>
          ) : null}
          <ul className="mt-4 divide-y divide-border border border-border">
            {supplyChecks(data).map((c) => (
              <Row key={c.name} c={c} />
            ))}
          </ul>
          {supplyChecks(data).some((c) => c.state === "fail") ? (
            <NoEvidenceNote>
              Not met means Scorecard's automated check didn't find the practice in public repo
              settings and files. It is not a vulnerability finding.
            </NoEvidenceNote>
          ) : null}
          <a
            href={viewerUrl(data.filedUnder ?? full)}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost mt-4 gap-2"
          >
            Full Scorecard report <ArrowUpRight className="size-3.5" />
          </a>
        </>
      )}
    </Panel>
  );
}
