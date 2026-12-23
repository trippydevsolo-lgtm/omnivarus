import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Minus, X } from "lucide-react";

import { NoEvidenceNote, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import type { CppCheck } from "@/lib/cppsec";
import { getCppSafety } from "@/lib/cppsec.functions";

import { useT } from "@/i18n";
import { interpolate } from "@/i18n/format";
const ICON = { good: Check, partial: Minus, review: AlertTriangle, none: X, na: Minus } as const;

function Row({ c }: { c: CppCheck }) {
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

/** Dossier panel: C and C++ memory-safety evidence (sanitizers, fuzzing, analysis, hardening, warnings, unchecked calls). */
export function CppSafetyPanel({ owner, name }: { owner: string; name: string }) {
  const tr = useT();
  const { data, isPending, refetch } = useQuery({
    queryKey: ["cppsec", `${owner}/${name}`.toLowerCase()],
    queryFn: () => getCppSafety({ data: { owner, name } }),
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  return (
    <Panel
      title={tr("C and C++ memory safety")}
      info="cppSafety"
      docs="cpp-safety"
      docsLabel={tr("How this works / what it doesn't check")}
      note={tr(
        "Read live from the repo's build files, GitHub workflows and a sample of its own C and C++ files, outside tests, examples and vendored code. Nothing is compiled or run. Never changes any Omnivarus score or flag.",
      )}
    >
      {isPending ? (
        <StateBox kind="loading">{tr("Reading C and C++ build files…")}</StateBox>
      ) : !data || data.status === "error" ? (
        <StateBox kind="error" onRetry={() => void refetch()}>
          {tr("Couldn't read this repo from GitHub just now.")}
        </StateBox>
      ) : !data.checked ? (
        <StateBox>{tr("Couldn't read the file list")}</StateBox>
      ) : !data.applies ? (
        <StateBox>
          {interpolate(
            tr(
              "Doesn't apply: {n} C or C++ source files outside tests and examples. The checks start at 3.",
            ),
            { n: data.sources },
          )}
        </StateBox>
      ) : (
        <>
          <TileGrid className="grid-cols-2 sm:grid-cols-4">
            <Tile label={tr("C/C++ source files")} value={String(data.sources)} />
            <Tile label={tr("Build files read")} value={String(data.read.build)} />
            <Tile label={tr("Workflows read")} value={String(data.read.workflow)} />
            <Tile label={tr("Source files sampled")} value={String(data.read.source)} />
          </TileGrid>
          <ul className="mt-4 divide-y divide-border border border-border">
            {data.checks.map((c) => (
              <Row key={c.id} c={c} />
            ))}
          </ul>
          {data.truncated ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "Large repo: GitHub returned only part of its file list, so some build files may not have been read.",
              )}
            </p>
          ) : null}
          {data.checks.some((c) => c.state === "review" || c.state === "partial") ? (
            <NoEvidenceNote>
              {tr(
                "A pattern here is something to look at, not a confirmed bug: strcpy into a buffer sized for it is safe, and many projects get hardening flags from the distro or toolchain that packages them rather than their own build files.",
              )}
            </NoEvidenceNote>
          ) : null}
          {data.checks.some((c) => c.state === "none") ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {tr(
                "No evidence found means Omnivarus didn't see it in the files it reads. It may still be set up elsewhere, such as a separate fuzzing repo or a CI service outside GitHub Actions. It is not a vulnerability finding.",
              )}
            </p>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "Counts only: which files and lines matched stays off public pages, as with every Omnivarus security finding. Owners can check the details with tools such as clang-tidy, cppcheck or CodeQL.",
            )}
          </p>
        </>
      )}
    </Panel>
  );
}
