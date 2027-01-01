import { useQueries } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Check, Minus } from "lucide-react";
import { FoldChevron } from "@/components/fold";
import { hueStyle } from "@/components/repo-bits";
import { SectorRing } from "@/components/sector-icon";

import { Panel, StateBox } from "@/components/kit";
import { AgentSecurityPanel } from "@/components/agent-security";
import { BuildIntegrityPanel, SecretsHygienePanel } from "@/components/build-security";
import { CppSafetyPanel } from "@/components/cpp-safety";
import { DependencySafetyPanel } from "@/components/dependency-safety";
import { IdentityPasskeysPanel } from "@/components/identity-passkeys";
import { InfraSafetyPanel } from "@/components/infra-safety";
import { MobileSafetyPanel } from "@/components/mobile-safety";
import { ContractSafetyPanel, ModelSafetyPanel } from "@/components/model-contract-safety";
import { StarCheckPanel } from "@/components/star-check";
import { SupplyChainPanel } from "@/components/supply-chain";
import { TRUST_JUMP_OFFSET } from "@/components/trust-jumps";
import type { BasicCheck } from "@/lib/basic-checks";
import { getAgentSecurity } from "@/lib/agentsec.functions";
import { getCppSafety } from "@/lib/cppsec.functions";
import { getDependencySafety } from "@/lib/depsec.functions";
import {
  FIT_ORDER,
  FIT_SEARCHED,
  FIT_TITLE,
  fitRows,
  fitSettled,
  type FitId,
  type FitReadings,
  type FitRow,
} from "@/lib/fit";
import { getRepoFit } from "@/lib/fit.functions";
import { getInfraSafety } from "@/lib/infrasec.functions";
import { getMobileSafety } from "@/lib/mobilesec.functions";
import { getModelSafety } from "@/lib/modelsec.functions";
import { getContractSafety } from "@/lib/contractsec.functions";
import { getPasskeys } from "@/lib/passkeys.functions";
import {
  LEVEL_LABEL,
  LEVEL_MEANS,
  UNIVERSAL,
  sectorCoverage,
  type CoveragePanel,
} from "@/lib/sector-coverage";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

const HOUR = 60 * 60 * 1000;

/**
 * The same queries the panels make (same keys), so React Query shares them: this adds one small
 * read (sign-in and crypto library families from the dependency list the panels already fetched).
 */
function useFitReadings(owner: string, name: string): FitReadings {
  const k = `${owner}/${name}`.toLowerCase();
  const data = { data: { owner, name } };
  const q = { staleTime: HOUR, retry: 1 } as const;
  const [deps, infra, cpp, mobile, models, contracts, agent, identity, fit] = useQueries({
    queries: [
      { ...q, queryKey: ["depsec", k], queryFn: () => getDependencySafety(data) },
      { ...q, queryKey: ["infrasec", k], queryFn: () => getInfraSafety(data) },
      { ...q, queryKey: ["cppsec", k], queryFn: () => getCppSafety(data) },
      { ...q, queryKey: ["mobilesec", k], queryFn: () => getMobileSafety(data) },
      { ...q, queryKey: ["modelsec", k], queryFn: () => getModelSafety(data) },
      { ...q, queryKey: ["contractsec", k], queryFn: () => getContractSafety(data) },
      { ...q, queryKey: ["agentsec", k], queryFn: () => getAgentSecurity(data) },
      { ...q, queryKey: ["passkeys", k], queryFn: () => getPasskeys(data) },
      { ...q, queryKey: ["repofit", k], queryFn: () => getRepoFit(data) },
    ],
  });
  // A failed request counts as answered (error), so one slow or broken panel never holds the order back.
  const done = <T,>(r: { data?: T; isError: boolean }) =>
    r.isError ? ({ status: "error" } as const) : r.data;
  return {
    deps: done(deps),
    infra: done(infra),
    cpp: done(cpp),
    mobile: done(mobile),
    models: done(models),
    contracts: done(contracts),
    agent: done(agent),
    identity: done(identity),
    fit: done(fit),
  } as FitReadings;
}

function FitBlock({
  rows,
  cryptoLibs,
  full,
}: {
  rows: FitRow[] | null;
  cryptoLibs: number;
  full: string;
}) {
  const tr = useT();
  const matched = rows?.filter((r) => r.state === "match") ?? [];
  const none = rows?.filter((r) => r.state === "none") ?? [];
  return (
    <Panel
      id="built-for-this-repo"
      className={TRUST_JUMP_OFFSET}
      title={tr("Built for this repo")}
      info="adaptivePanels"
      docs="adaptive-panels"
      docsLabel={tr("How panels are matched")}
      note={tr(
        "Panels are matched to evidence in the repo's own files and dependency list, read live when the dossier opens. Not found doesn't mean safe: it only means Omnivarus didn't see it in the files it reads. Never changes any Omnivarus score or flag.",
      )}
    >
      {!rows ? (
        <StateBox kind="loading">{tr("Matching panels to this repo's files…")}</StateBox>
      ) : (
        <div className="space-y-4">
          {matched.length ? (
            <ul className="card block divide-y divide-border">
              {matched.map((r) => (
                <li key={r.id} className="p-3">
                  <a
                    href={`#panel-${r.id}`}
                    className="flex min-h-11 items-center justify-between gap-3 hover:text-signal"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Check className="size-4 shrink-0 text-signal" aria-hidden="true" />
                      <span className="label-mono text-foreground">{tr(FIT_TITLE[r.id])}</span>
                    </span>
                    <ArrowDown
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </a>
                  <ul className="mt-1 flex flex-wrap gap-1.5 pl-6">
                    {r.evidence.map((e, i) => (
                      <li
                        key={i}
                        className="tag max-w-full whitespace-normal break-words border-border text-muted-foreground"
                      >
                        {tr(e.text, e.vars)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <StateBox>
              {tr("No repo-specific panel matched. The checks every repo gets are below.")}
            </StateBox>
          )}
          <p className="text-xs text-muted-foreground">
            {tr("Always checked: supply chain, CI/CD and build integrity, secrets hygiene.")}
          </p>
          {cryptoLibs > 0 ? (
            <Link
              to="/scanner"
              search={{ repo: full }}
              className="flex min-h-11 items-center justify-between gap-3 bg-foreground/[0.035] p-3 text-sm transition-colors hover:bg-signal/10 hover:text-signal"
            >
              <span className="min-w-0">
                {cryptoLibs === 1
                  ? tr("1 crypto library in the dependency list: see Q-Day readiness")
                  : tr("{n} crypto libraries in the dependency list: see Q-Day readiness", {
                      n: cryptoLibs,
                    })}
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ) : null}
          {none.length ? (
            <details className="card block group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 p-3 text-sm [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  {tr("Checked, doesn't apply here ({n})", { n: none.length })}
                </span>
                <FoldChevron />
              </summary>
              <ul className="space-y-2 border-t border-border p-3">
                {none.map((r) => (
                  <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-xs">
                    <Minus className="mt-0.5 size-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>
                      <span className="label-mono text-foreground">{tr(FIT_TITLE[r.id])}</span>
                      <span className="block text-muted-foreground">
                        {tr("Looked for: {what}", { what: tr(FIT_SEARCHED[r.id]) })}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      )}
    </Panel>
  );
}

/**
 * How deep the checks go for the repo's sector: a hand-written label per sector, so people know what
 * a dossier can't tell them before they read the panels. Display only.
 */
function SectorCoverageBlock({
  sector,
  full,
  rows,
}: {
  sector: string | null;
  full: string;
  /** Null until every panel has answered; a chip only says "doesn't apply" once its panel said so. */
  rows: FitRow[] | null;
}) {
  const state = (p: FitId) => rows?.find((r) => r.id === p)?.state ?? "unknown";
  const tr = useT();
  const c = sectorCoverage(sector);
  const title = (p: CoveragePanel) => (p === "qday" ? tr("Q-Day readiness") : tr(FIT_TITLE[p]));
  return (
    <Panel
      id="sector-coverage"
      className={TRUST_JUMP_OFFSET}
      title={tr("Coverage for this sector")}
      info="sectorCoverage"
      docs="sector-coverage"
      docsLabel={tr("Coverage by sector")}
    >
      {!sector || !c ? (
        <p className="card p-4 text-sm text-muted-foreground">
          {tr(
            "This repo isn't in a sector yet, so it has no coverage label. The checks every repo gets still apply, and the panels below are matched to its own files.",
          )}
        </p>
      ) : (
        <div className="card card-wide text-sm" data-testid="coverage-card">
          <span className="flex h-6 items-start">
            <span
              className="card-tab"
              data-tone={c.level === "deep" ? "signal" : c.level === "basic" ? "warn" : undefined}
            >
              {tr(LEVEL_LABEL[c.level])}
            </span>
          </span>
          <div className="flex items-start gap-3 px-4 pt-4" style={hueStyle(sector)}>
            <SectorRing sector={sector} />
            <div className="min-w-0">
              <Link
                to="/sector/$name"
                params={{ name: sector }}
                className="label-mono inline-flex min-h-6 items-center text-foreground hover:text-signal"
              >
                {sector}
              </Link>
              <p className="mt-1 text-muted-foreground">{tr(LEVEL_MEANS[c.level])}</p>
            </div>
          </div>
          <dl className="mt-4 divide-y divide-border border-t border-border px-4">
            {c.adds ? (
              <div className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
                <dt className="label-mono text-signal">
                  {c.level === "deep" ? tr("Goes deeper") : tr("Also checks")}
                </dt>
                <dd className="text-muted-foreground">{tr(c.adds)}</dd>
              </div>
            ) : null}
            <div className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
              <dt className="label-mono text-warn">{tr("Not checked")}</dt>
              <dd className="text-muted-foreground">{tr(c.notChecked)}</dd>
            </div>
          </dl>
          {c.panels.length ? (
            <ul className="flex flex-wrap gap-1.5 border-t border-border px-4 py-3">
              {c.panels.map((p) => (
                <li key={p}>
                  {p === "qday" ? (
                    <Link to="/scanner" search={{ repo: full }} className="btn-ghost px-2">
                      {title(p)}
                    </Link>
                  ) : state(p) === "match" ? (
                    <a href={`#panel-${p}`} className="btn-line px-2">
                      {title(p)}
                    </a>
                  ) : (
                    <span className="well inline-flex min-h-11 items-center px-2 text-xs text-muted-foreground">
                      {state(p) === "none"
                        ? tr("{panel}: doesn't apply to this repo", { panel: title(p) })
                        : title(p)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="card-foot px-4 py-3">
            <p className="text-xs text-muted-foreground">{tr(UNIVERSAL)}</p>
          </div>
        </div>
      )}
    </Panel>
  );
}

/** Panels that don't apply sit in one closed group and only mount (and read) when it's opened. */
function NotApplicable({ count, children }: { count: number; children: ReactNode }) {
  const tr = useT();
  const [open, setOpen] = useState(false);
  return (
    <details
      className="well group min-w-0"
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 p-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          {count === 1
            ? tr("1 panel that doesn't apply to this repo")
            : tr("{n} panels that don't apply to this repo", { n: count })}
        </span>
        <FoldChevron />
      </summary>
      {open ? <div className="space-y-10 border-t border-border p-4">{children}</div> : null}
    </details>
  );
}

/**
 * Trust & security safety panels in an order that fits the repo: panels with evidence first, then the
 * ones every repo gets, then a closed group for checks that don't apply. Until every reading has
 * answered, the default order shows, and it changes once.
 */
export function PeopleSafetyPanels({
  owner,
  name,
  full,
  sector,
  basic,
}: {
  owner: string;
  name: string;
  full: string;
  sector: string | null;
  /** Basic file checks, shown in Supply chain when Scorecard has no reading. */
  basic?: BasicCheck[] | undefined;
}) {
  const readings = useFitReadings(owner, name);
  const settled = fitSettled(readings);
  const rows = settled ? fitRows(readings) : null;
  const fit = readings.fit?.status === "ok" ? readings.fit.result : null;

  const panel: Record<FitId, ReactNode> = {
    deps: <DependencySafetyPanel owner={owner} name={name} />,
    infra: <InfraSafetyPanel owner={owner} name={name} />,
    cpp: <CppSafetyPanel owner={owner} name={name} />,
    mobile: <MobileSafetyPanel owner={owner} name={name} />,
    models: <ModelSafetyPanel owner={owner} name={name} />,
    contracts: <ContractSafetyPanel owner={owner} name={name} />,
    agent: <AgentSecurityPanel owner={owner} name={name} />,
    identity: <IdentityPasskeysPanel owner={owner} name={name} />,
  };
  const wrap = (id: FitId) => (
    <div key={id} id={`panel-${id}`} className="min-w-0 scroll-mt-[calc(var(--header-h)+5.375rem)]">
      {panel[id]}
    </div>
  );
  // Each always-on panel carries the anchor the Trust & security jump links point at.
  const anchor = (id: string, node: ReactNode) => (
    <div key={id} id={id} className={cn("min-w-0", TRUST_JUMP_OFFSET)}>
      {node}
    </div>
  );
  const always = [
    anchor("trust-supply", <SupplyChainPanel owner={owner} name={name} basic={basic} />),
    anchor("trust-build", <BuildIntegrityPanel owner={owner} name={name} />),
    anchor("trust-secrets", <SecretsHygienePanel owner={owner} name={name} />),
    anchor("trust-stargazers", <StarCheckPanel owner={owner} name={name} />),
  ];
  const coverage = <SectorCoverageBlock key="coverage" sector={sector} full={full} rows={rows} />;
  const block = <FitBlock key="fit" rows={rows} cryptoLibs={fit?.cryptoLibs ?? 0} full={full} />;

  if (!rows) {
    // Default order while readings arrive (the order before adaptive panels).
    return (
      <>
        {coverage}
        {block}
        {always[0]}
        {wrap("deps")}
        {wrap("infra")}
        {wrap("cpp")}
        {wrap("mobile")}
        {wrap("models")}
        {wrap("contracts")}
        {always[1]}
        {always[2]}
        {always[3]}
        {wrap("agent")}
        {wrap("identity")}
      </>
    );
  }
  const by = (s: FitRow["state"]) =>
    FIT_ORDER.filter((id) => rows.find((r) => r.id === id)?.state === s);
  const none = by("none");
  return (
    <>
      {coverage}
      {block}
      {by("match").map(wrap)}
      {always}
      {by("unknown").map(wrap)}
      {none.length ? (
        <NotApplicable key="na" count={none.length}>
          {none.map(wrap)}
        </NotApplicable>
      ) : null}
    </>
  );
}
