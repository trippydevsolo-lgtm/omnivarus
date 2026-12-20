import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { stateWord, tally, type BuildCheck } from "@/lib/buildsec";
import { getBuildSecurity } from "@/lib/buildsec.functions";

import { msg, useT } from "@/i18n";
const ICON = { good: Check, partial: Minus, review: AlertTriangle, none: X, na: Minus } as const;

function Row({ c }: { c: BuildCheck }) {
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
            {tr(stateWord(c))}
          </span>
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">{tr(c.what)}</span>
        <span className="label-mono mt-1 block break-words text-foreground/80">{tr(c.detail)}</span>
      </span>
    </li>
  );
}

function useBuildSecurity(owner: string, name: string) {
  return useQuery({
    queryKey: ["buildsec", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getBuildSecurity({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}

const REVIEW_LINE = msg(
  "Pattern to review means a known risky pattern appears in the public files. It is not a confirmed vulnerability: the step may be safe in context.",
);

/** Dossier panel: CI/CD and build integrity plus cloud identity, read live from public workflow files. */
export function BuildIntegrityPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending, refetch } = useBuildSecurity(owner, name);
  return (
    <Panel
      title={tr("CI/CD and build integrity")}
      info="buildIntegrity"
      docs="build-integrity"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Read live from the repo's public GitHub Actions workflow files and recent release file names. Omnivarus does not run workflows, see repo settings or test the build. Never changes any Omnivarus score.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading workflow files…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : (
        (() => {
          const b = data.build;
          const t = tally(b.checks);
          return (
            <>
              {!b.hasWorkflows ? (
                <StateBox>{tr("No GitHub Actions workflows found.")}</StateBox>
              ) : (
                <TileGrid className="grid-cols-2">
                  <Tile
                    label={tr("Workflows read")}
                    value={`${b.read}`}
                    hint={b.workflowCount > b.read ? `of ${b.workflowCount} (first 25)` : undefined}
                  />
                  <Tile
                    label={tr("Checks with evidence")}
                    value={`${t.good} of ${t.applies}`}
                    hint={t.review > 0 ? `${t.review} to review` : tr("0 to review")}
                  />
                </TileGrid>
              )}
              <ul className="mt-4 divide-y divide-border border border-border">
                {b.checks.map((c) => (
                  <Row key={c.id} c={c} />
                ))}
              </ul>
              <p className="label-mono mt-4 text-muted-foreground">
                {tr("Cloud identity, partly visible")}
              </p>
              <ul className="mt-2 divide-y divide-border border border-border">
                <Row c={b.cloud} />
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                {tr(
                  "Only deploy and publish steps written in workflow files are visible. Cloud accounts, roles and service-account permissions can't be seen from GitHub.",
                )}
              </p>
              {[...b.checks, b.cloud].some((c) => c.state === "review") ? (
                <NoEvidenceNote>{tr(REVIEW_LINE)}</NoEvidenceNote>
              ) : null}
              {[...b.checks, b.cloud].some((c) => c.state === "none") ? <NoEvidenceNote /> : null}
            </>
          );
        })()
      )}
    </Panel>
  );
}

/** Dossier panel: secrets hygiene from file names and scanner configs. Never opens secret-prone files. */
export function SecretsHygienePanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending, refetch } = useBuildSecurity(owner, name);
  return (
    <Panel
      title={tr("Secrets hygiene")}
      info="secretsHygiene"
      docs="secrets-hygiene"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Thin evidence by design: GitHub's own secret-scanning alerts are private to owners, so Omnivarus sees only file names, workflow files, .gitignore and pre-commit config. Secret-prone files are never opened, and their paths are not shown. Never changes any Omnivarus score.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading file list…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : (
        <>
          <ul className="divide-y divide-border border border-border">
            {data.secrets.checks.map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </ul>
          {data.secrets.truncated ? (
            <p className="label-mono mt-3 text-warn">
              {tr("Very large repo: GitHub returned only part of the file list.")}
            </p>
          ) : null}
          {data.secrets.riskyKinds.length > 0 ? (
            <NoEvidenceNote>
              {tr(
                "A file name is not a leak: the file may hold placeholders. Owners can check their own repo; Omnivarus never opens these files or shows their paths.",
              )}
            </NoEvidenceNote>
          ) : null}
          {data.secrets.checks.some((c) => c.state === "none") ? <NoEvidenceNote /> : null}
        </>
      )}
    </Panel>
  );
}
