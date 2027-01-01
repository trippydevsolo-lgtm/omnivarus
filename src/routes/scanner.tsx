import { RouteError } from "@/components/route-states";
import { previewText } from "@/lib/feeds";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { PqReport } from "@/components/pq-report";
import { ScanTimer, SharePanel, StepTrail } from "@/components/scan-flow";
import { SCAN_EXAMPLES, currentStep } from "@/lib/scan-flow";
import { Breadcrumbs, DocsLink, StateBox } from "@/components/kit";
import { SectionLabel } from "@/components/repo-bits";
import { startScan } from "@/lib/pq.functions";
import { REPORTS_PAGE_SIZE, scanGrade } from "@/lib/pq";
import { RECENT_SCANS_KEY, recentScansQuery, scanQuery } from "@/lib/pq.queries";
import { Pager } from "@/components/pager";
import { useSessionUser } from "@/lib/session";

import { msg, useT, useNum } from "@/i18n";
const REPO_RE = /^([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})$/;
const parseRepo = (value: string | undefined) => {
  const m = REPO_RE.exec(
    (value ?? "")
      .trim()
      .replace(/^https?:\/\/github\.com\//i, "")
      .replace(/\/+$/, ""),
  );
  return m && m[1] && m[2] ? { owner: m[1], name: m[2] } : null;
};

export const Route = createFileRoute("/scanner")({
  validateSearch: z.object({
    repo: z.string().optional(),
    /** Page of the "Latest reports" list. */
    reports: z.number().int().min(1).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ repo: search.repo, reports: search.reports ?? 1 }),
  loader: async ({ context, deps }) => {
    const target = parseRepo(deps.repo);
    const [recent, scan] = await Promise.all([
      context.queryClient.ensureQueryData(recentScansQuery(deps.reports)),
      target ? context.queryClient.ensureQueryData(scanQuery(target.owner, target.name)) : null,
    ]);
    return { recent, scan };
  },
  head: () => ({
    meta: [
      { title: "Post-quantum scanner — is this repo ready for quantum-safe crypto? · Omnivarus" },
      {
        name: "description",
        content:
          "Scan any public GitHub repository for RSA and elliptic-curve cryptography, check ML-KEM and ML-DSA support, and get a migration guide. Free.",
      },
      { property: "og:title", content: previewText("Post-quantum scanner — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "Find quantum-vulnerable cryptography in a repository and what to replace it with.",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScannerPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("The scanner could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: function NotFound() {
    const tr = useT();
    return (
      <p className="label-mono mx-auto max-w-[100rem] px-6 py-24 text-warn">{tr("Not found.")}</p>
    );
  },
});

const CHECKS = [
  [
    msg("Vulnerable algorithms"),
    msg("RSA, ECDSA / ECDH and Curve25519 in the repository's code and in its dependency list."),
  ],
  [
    msg("PQC readiness score"),
    msg("Whether the code already supports ML-KEM (FIPS 203) or ML-DSA (FIPS 204)."),
  ],
  [
    msg("Migration guide"),
    msg("A suggested replacement for every finding, in the order worth doing them."),
  ],
  [
    msg("Other risks"),
    msg(
      "Published advisories, dependencies with known vulnerabilities, missing security policy, stale code.",
    ),
  ],
] as const;

function ScannerPage() {
  const num = useNum();
  const tr = useT();
  const { repo, reports } = Route.useSearch();
  const loaded = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const user = useSessionUser();
  const qc = useQueryClient();
  const target = parseRepo(repo);
  const [input, setInput] = useState(repo ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const reportsPage = reports ?? 1;
  const { data: recentPage } = useSuspenseQuery({
    ...recentScansQuery(reportsPage),
    initialData: loaded.recent,
  });
  const recent = recentPage.rows;
  const reportPages = Math.max(1, Math.ceil(recentPage.total / REPORTS_PAGE_SIZE));
  const reportsTop = useRef<HTMLElement>(null);
  const goReports = (p: number) => {
    void navigate({
      search: (prev) => ({ ...prev, reports: p === 1 ? undefined : p }),
      resetScroll: false,
    });
    reportsTop.current?.scrollIntoView({ block: "start" });
  };
  const { data: scan } = useQuery({
    ...scanQuery(target?.owner ?? "", target?.name ?? ""),
    enabled: target !== null,
    initialData: loaded.scan,
  });

  const run = useServerFn(startScan);
  const start = useMutation({
    mutationFn: (t: { owner: string; name: string }) => run({ data: t }),
    onSuccess: (outcome, t) => {
      if (!("result" in outcome)) {
        setScanError(
          outcome.status === "busy"
            ? "Another scan is running. Try again in about a minute."
            : outcome.status === "limited"
              ? "You've added a lot of new repos this hour. Try again later, or scan one Omnivarus already tracks."
              : "GitHub didn't return that repository. Check the spelling; private repos can't be scanned.",
        );
      } else {
        setScanError(null);
        void qc.invalidateQueries({ queryKey: scanQuery(t.owner, t.name).queryKey });
        void qc.invalidateQueries({ queryKey: RECENT_SCANS_KEY });
      }
    },
    onMutate: () => setScanError(null),
    onError: () => {
      setScanError("The scan didn't finish. Please try again.");
      toast("The scan didn't finish. Please try again.");
    },
  });

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      {/* Title block centered like every PageHeader; the steps and form below stay left. */}
      <header className="text-center [&_.flex]:justify-center [&_nav_ol]:justify-center">
        <Breadcrumbs>
          <Link to="/">{tr("Radar")}</Link>
          {target ? <Link to="/scanner">{tr("Scanner")}</Link> : <span>{tr("Scanner")}</span>}
          {target ? (
            <span>
              {target.owner}/{target.name}
            </span>
          ) : null}
        </Breadcrumbs>
        <p className="label-mono mt-4 flex flex-wrap gap-x-5 gap-y-2">
          <Link to="/qday" className="text-signal underline underline-offset-4">
            {tr("Q-Day clock: what this is about")}
          </Link>
          <Link to="/qday/leaderboard" className="text-signal underline underline-offset-4">
            {tr("Readiness leaderboard")}
          </Link>
        </p>
        <div className="mt-6">
          <SectionLabel>{tr("Post-quantum scanner · free")}</SectionLabel>
        </div>
        <h1 className="display-xl mx-auto mt-2 max-w-4xl uppercase">
          {tr("Will this repo survive")} <span className="text-hot">{tr("Q-day?")}</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
          {tr(
            "Quantum computers will break RSA and elliptic-curve cryptography. Point the scanner at any public repository to see where those algorithms appear, whether it already speaks ML-KEM or ML-DSA, and what to swap in.",
          )}
        </p>
        <DocsLink to="post-quantum" className="mt-3">
          {tr("How the scan works and what it doesn't check")}
        </DocsLink>
      </header>

      <StepTrail now={currentStep(target !== null, Boolean(scan))} />

      <form
        className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const next = parseRepo(input);
          if (!next) {
            setFormError("Enter a repository as owner/name, for example open-quantum-safe/liboqs.");
            return;
          }
          setFormError(null);
          setScanError(null);
          void navigate({ search: { repo: `${next.owner}/${next.name}` } });
        }}
      >
        <label htmlFor="scan-repo" className="sr-only">
          {tr("Repository (owner/name)")}
        </label>
        <input
          id="scan-repo"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={tr("owner/name")}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={formError ? "scan-error" : undefined}
          className="field h-12 min-w-0 px-4 font-mono"
        />
        <button
          type="submit"
          className="label-mono h-12 bg-signal px-6 font-bold text-primary-foreground"
        >
          {tr("Open report")}
        </button>
      </form>
      {formError ? (
        <p id="scan-error" role="alert" className="label-mono mt-2 text-warn">
          {formError}
        </p>
      ) : null}
      {!target ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="label-mono text-muted-foreground">{tr("Try one:")}</span>
          {SCAN_EXAMPLES.map((r) => (
            <Link
              key={r}
              to="/scanner"
              search={{ repo: r }}
              onClick={() => setInput(r)}
              className="chip font-mono normal-case"
            >
              {r}
            </Link>
          ))}
        </div>
      ) : null}

      {target ? (
        <div className="mt-12">
          {scan ? (
            <>
              {scan.fullName.toLowerCase() !== `${target.owner}/${target.name}`.toLowerCase() ? (
                <p className="mb-4 text-sm text-muted-foreground">
                  {target.owner}/{tr("{name} moved on GitHub and is now", { name: target.name })}{" "}
                  <span className="font-mono text-foreground">{scan.fullName}</span>
                  {tr(". This is its report.")} <DocsLink to="moved-repos" />
                </p>
              ) : null}
              <PqReport
                fullName={scan.fullName}
                score={scan.score}
                result={scan.result}
                scannedAt={scan.scannedAt}
              />
              <div className="mt-8 flex flex-wrap gap-2">
                <Link to="/repo/$owner/$name" params={target} className="btn-ghost">
                  {tr("Open repo dossier")}
                </Link>
                {user ? (
                  <button
                    type="button"
                    disabled={start.isPending}
                    onClick={() => start.mutate(target)}
                    className="btn-ghost"
                  >
                    {start.isPending ? tr("Scanning…") : tr("Scan again")}
                  </button>
                ) : (
                  <Link to="/auth" className="btn-ghost">
                    {tr("Sign in to scan again")}
                  </Link>
                )}
              </div>
              <ScanTimer running={start.isPending} />
              {scanError ? (
                <p role="alert" className="label-mono mt-3 text-warn">
                  {scanError}
                </p>
              ) : null}
              <SharePanel
                fullName={scan.fullName}
                grade={scanGrade(scan.score, scan.result.codeSearched)}
                score={scan.score}
              />
            </>
          ) : (
            <div className="card items-start p-6 sm:p-10">
              <ShieldCheck className="size-10 text-signal" aria-hidden="true" />
              <h2 className="display-md mt-4 max-w-full break-words [overflow-wrap:anywhere]">
                {target.owner}/{target.name}
              </h2>
              <p className="mt-2 max-w-xl text-muted-foreground">
                {tr("No report on file yet. A scan takes about ten seconds.")}
              </p>
              {user ? (
                <button
                  type="button"
                  disabled={start.isPending}
                  onClick={() => start.mutate(target)}
                  className="label-mono mt-6 min-h-11 bg-signal px-6 py-3 font-bold text-primary-foreground disabled:opacity-60"
                >
                  {start.isPending ? tr("Scanning…") : tr("Run scan")}
                </button>
              ) : (
                <p className="mt-6 text-sm text-muted-foreground">
                  {tr("Reports are free to read.")}{" "}
                  <Link to="/auth" className="text-signal underline underline-offset-4">
                    {tr("Sign in")}
                  </Link>{" "}
                  {tr("to run a new scan — scans share a limited GitHub search allowance.")}
                </p>
              )}
              <ScanTimer running={start.isPending} />
              {scanError ? (
                <p role="alert" className="label-mono mt-3 text-warn">
                  {scanError}
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CHECKS.map(([title, text], i) => (
            <li key={title} className="card">
              <p className="card-tab num">{String(i + 1).padStart(2, "0")}</p>
              <div className="px-6 pt-4 pb-6">
                <h2 className="display-sm">{tr(title)}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{tr(text)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section
        ref={reportsTop}
        id="latest-reports"
        className="mt-16 scroll-mt-[calc(var(--header-h)+1.5rem)]"
      >
        <SectionLabel>
          {tr("Latest reports")}
          {recentPage.total > 0 ? ` · ${tr("{n} in all", { n: num(recentPage.total) })}` : ""}
        </SectionLabel>
        {recent.length === 0 ? (
          <StateBox className="mt-4">{tr("No reports yet. Yours could be the first.")}</StateBox>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((r) => (
              <li key={r.full_name} className="min-w-0">
                {/* The whole card opens the report; the Open label in the footer is decoration. */}
                <Link to="/scanner" search={{ repo: r.full_name }} className="card h-full">
                  <span
                    className="card-tab"
                    data-tone={r.score !== null && r.score >= 80 ? "signal" : undefined}
                  >
                    {tr(scanGrade(r.score, r.codeSearched))}
                  </span>
                  <span className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 pt-3 pb-4">
                    <span className="min-w-0 font-mono text-sm break-words [overflow-wrap:anywhere]">
                      <span className="text-muted-foreground">{r.full_name.split("/")[0]}/</span>
                      {r.full_name.split("/").slice(1).join("/")}
                    </span>
                    <span
                      className={`num-display text-3xl ${r.score === null ? "text-muted-foreground" : r.score >= 80 ? "text-signal" : r.score >= 55 ? "text-warn" : "text-hot"}`}
                    >
                      {r.score ?? "—"}
                      {r.score === null ? null : (
                        <span className="text-sm text-muted-foreground">/100</span>
                      )}
                    </span>
                  </span>
                  <span className="card-foot px-4 py-3">
                    <span className="label-mono text-muted-foreground">
                      {tr("Scanned")} {r.scanned_at.slice(0, 10)}
                    </span>
                    <span aria-hidden="true" className="btn-cut min-h-11 md:pointer-fine:min-h-9">
                      {tr("Open")} <ArrowUpRight className="size-3" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pager
          page={Math.min(reportsPage, reportPages)}
          pages={reportPages}
          onPage={goReports}
          label={tr("Latest reports pages")}
          className="mt-6"
        />
      </section>
    </div>
  );
}
