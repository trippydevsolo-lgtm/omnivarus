import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import type { CheckState } from "@/lib/buildsec";
import { getContractSafety } from "@/lib/contractsec.functions";
import { getModelSafety } from "@/lib/modelsec.functions";

import { useT } from "@/i18n";

type Check = {
  id: string;
  label: string;
  what: string;
  state: CheckState;
  word: string;
  detail: string;
};
const ICON = { good: Check, partial: Minus, review: AlertTriangle, none: X, na: Minus } as const;

function Row({ c }: { c: Check }) {
  const tr = useT();
  const Icon = ICON[c.state];
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 bg-background p-3">
      <Icon
        className={`mt-0.5 size-4 ${c.state === "good" ? "text-signal" : c.state === "review" ? "text-warn" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="label-mono text-foreground">{tr(c.label)}</span>
          <span
            className={`label-mono ${c.state === "review" ? "text-warn" : "text-muted-foreground"}`}
          >
            {tr(c.word)}
          </span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{tr(c.what)}</span>
        <span className="label-mono mt-1 block break-words text-foreground/80">{tr(c.detail)}</span>
      </span>
    </li>
  );
}

function Truncated({ on }: { on: boolean }) {
  const tr = useT();
  return on ? (
    <p className="mt-3 text-xs text-muted-foreground">
      {tr(
        "Large repo: GitHub returned only part of its file list, so some files may not have been counted.",
      )}
    </p>
  ) : null;
}

/** Dossier panel: model weights and data files that can run code when loaded, loaders, notebooks. */
export function ModelSafetyPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["modelsec", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getModelSafety({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  return (
    <Panel
      title={tr("Model and data files")}
      info="modelSafety"
      docs="model-safety"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Read live from the repo's file list and up to 30 of its Python files, outside tests and dependencies. No model or data file is downloaded, loaded or run. Never changes any Omnivarus score or flag.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading model, data and Python files…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : !data.checked ? (
        <StateBox>{tr("Couldn't read the file list")}</StateBox>
      ) : !data.applies ? (
        <StateBox>
          {tr(
            "Doesn't apply: no model or data files, notebooks or ML library imports outside tests.",
          )}
        </StateBox>
      ) : (
        <>
          <TileGrid className="grid-cols-2 sm:grid-cols-4">
            <Tile label={tr("Pickle-based files")} value={String(data.counts.pickleFiles)} />
            <Tile label={tr("Safer-format files")} value={String(data.counts.safeFiles)} />
            <Tile label={tr("Notebooks")} value={String(data.counts.notebooks)} />
            <Tile label={tr("Python files read")} value={String(data.counts.sourcesRead)} />
          </TileGrid>
          <ul className="mt-4 divide-y divide-border border border-border">
            {data.checks.map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </ul>
          <Truncated on={data.truncated} />
          {data.checks.some((c) => c.state === "review") ? (
            <NoEvidenceNote>
              {tr(
                "A pattern here is something to look at, not a confirmed problem: a pickle file the project made itself is as safe as the project, and an unpickling call may only ever read the project's own files. The risk is loading one from someone you don't trust. Prefer safetensors, and torch.load with weights_only=True.",
              )}
            </NoEvidenceNote>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "Counts only: which files and lines matched stays off public pages, as with every Omnivarus security finding. Owners can scan model files with tools such as picklescan, ModelScan or fickling.",
            )}
          </p>
        </>
      )}
    </Panel>
  );
}

/** Dossier panel: smart contract project hygiene. Not a contract audit. */
export function ContractSafetyPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["contractsec", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getContractSafety({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  return (
    <Panel
      title={tr("Smart contract project hygiene")}
      info="contractSafety"
      docs="contract-safety"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Not a contract audit: Omnivarus never reads what the contracts do and never says one is safe. Read live from the repo's file names and up to 15 CI workflows. Nothing is compiled, deployed or run. Never changes any Omnivarus score or flag.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading contract project files…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : !data.checked ? (
        <StateBox>{tr("Couldn't read the file list")}</StateBox>
      ) : !data.applies ? (
        <StateBox>
          {tr(
            "Doesn't apply: no Solidity, Vyper, Move or Cairo sources and no contract framework files outside dependencies.",
          )}
        </StateBox>
      ) : (
        <>
          <TileGrid className="grid-cols-2 sm:grid-cols-3">
            <Tile label={tr("Contract files")} value={String(data.counts.contracts)} />
            <Tile label={tr("Framework files")} value={String(data.counts.frameworks)} />
            <Tile label={tr("CI workflows read")} value={String(data.counts.workflowsRead)} />
          </TileGrid>
          <ul className="mt-4 divide-y divide-border border border-border">
            {data.checks.map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </ul>
          <Truncated on={data.truncated} />
          {data.checks.some((c) => c.state === "review") ? (
            <NoEvidenceNote>
              {tr(
                "A file that looks like a wallet key may be a throwaway test key for a local chain. If it holds a real key, treat that wallet as exposed: move its funds and stop using it.",
              )}
            </NoEvidenceNote>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "Tests, analyzers and an audit report are signs of care, not proof the contracts are safe. Before trusting a contract with money, read a current audit from a firm you can check, for the exact deployed version. Counts only: file names stay off public pages.",
            )}
          </p>
        </>
      )}
    </Panel>
  );
}
