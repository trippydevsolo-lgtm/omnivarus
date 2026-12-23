import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import type { InfraCheck } from "@/lib/infrasec";
import { getInfraSafety } from "@/lib/infrasec.functions";

import { useT } from "@/i18n";
const ICON = { good: Check, partial: Minus, review: AlertTriangle, none: X, na: Minus } as const;

function Row({ c }: { c: InfraCheck }) {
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

/** Dossier panel: Dockerfile, Compose, Kubernetes and Terraform safety patterns. */
export function InfraSafetyPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["infrasec", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getInfraSafety({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const capped =
    data && data.status === "ok"
      ? (["docker", "compose", "terraform"] as const).some((k) => data.seen[k] > data.read[k])
      : false;
  return (
    <Panel
      title={tr("Containers and infrastructure")}
      info="infraSafety"
      docs="infra-safety"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Read live from the repo's Dockerfiles, Compose files, Kubernetes manifests and Terraform, outside tests and examples. Text patterns only: nothing is built, run or applied. Never changes any Omnivarus score or flag.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading infrastructure files…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : (
        <>
          <TileGrid className="grid-cols-2 sm:grid-cols-4">
            <Tile label={tr("Dockerfiles")} value={String(data.read.docker)} />
            <Tile label={tr("Compose files")} value={String(data.read.compose)} />
            <Tile label={tr("Kubernetes workloads")} value={String(data.read.k8s)} />
            <Tile label={tr("Terraform files")} value={String(data.read.terraform)} />
          </TileGrid>
          <ul className="mt-4 divide-y divide-border border border-border">
            {data.checks.map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </ul>
          {capped || data.truncated ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "Large repo: only part of its infrastructure files were read (at most 15 Dockerfiles, 10 Compose files, 25 Kubernetes files and 40 Terraform files).",
              )}
            </p>
          ) : null}
          {data.checks.some((c) => c.state === "review") ? (
            <NoEvidenceNote>
              {tr(
                "A pattern here is something to look at, not a confirmed problem: a web server is meant to be open to the internet, a local-dev Compose file may be privileged on purpose, and a value that looks like a secret may be a placeholder.",
              )}
            </NoEvidenceNote>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "Counts only: which files and lines matched stays off public pages, as with every Omnivarus security finding. Owners can check the details with tools such as Trivy, Checkov or Hadolint.",
            )}
          </p>
          {data.checks.some((c) => c.state === "good") ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "Not seen means none showed up in what Omnivarus reads. It doesn't mean the setup is safe.",
              )}
            </p>
          ) : null}
        </>
      )}
    </Panel>
  );
}
