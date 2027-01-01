import { RouteError } from "@/components/route-states";
import { previewText } from "@/lib/feeds";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useRef } from "react";
import { z } from "zod";

import { OrderToggle } from "@/components/order-toggle";
import { Pager } from "@/components/pager";

import {
  DocsLink,
  Breadcrumbs,
  PageHeader,
  Panel,
  Meter,
  rank2,
  StateBox,
  T,
  Tile,
  TileGrid,
} from "@/components/kit";
import {
  CURVE_WATCH_LABEL,
  EVIDENCE_LABEL,
  type CurveWatch,
  type EvidenceLevel,
} from "@/lib/evidence";
import { scanGrade } from "@/lib/pq";
import { boardQuery } from "@/lib/pq.queries";
import { KIND_LABEL, MIN_GROUP, groupReadiness, rankBoard } from "@/lib/qday";
import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
const PAGE_SIZE = 25;

export const Route = createFileRoute("/qday/leaderboard")({
  validateSearch: z.object({
    page: z.number().int().min(1).optional().catch(undefined),
    asc: z.boolean().optional().catch(undefined),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(boardQuery),
  head: () => ({
    meta: [
      { title: "Q-Day readiness leaderboard — Omnivarus" },
      {
        name: "description",
        content:
          "Widely used crypto, auth and infrastructure libraries ranked by a first-pass post-quantum readiness reading.",
      },
      { property: "og:title", content: previewText("Q-Day readiness leaderboard — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "Which open-source libraries already ship ML-KEM and ML-DSA. First-pass readings, not a security audit.",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Leaderboard,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The leaderboard could not load. Try again shortly.")}
    </RouteError>
  ),
  notFoundComponent: () => null,
});

const tone = (score: number | null) =>
  score === null
    ? "text-muted-foreground"
    : score >= 80
      ? "text-signal"
      : score >= 55
        ? "text-foreground"
        : "text-warn";

function Groups({ rows }: { rows: { key: string; scored: number; average: number | null }[] }) {
  const tr = useT();
  return (
    <ul className="card mt-3">
      {rows.map((g) => (
        <li
          key={g.key}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
        >
          <div className="min-w-0">
            <p className="break-words font-mono text-sm">{g.key}</p>
            <div className="mt-2 h-1 bg-surface" aria-hidden="true">
              {g.average !== null ? (
                <div className="h-1 bg-signal" style={{ width: `${g.average}%` }} />
              ) : null}
            </div>
          </div>
          {g.average !== null ? (
            <span className={cn("num-display text-lg", tone(g.average))}>
              {g.average}
              <span className="text-xs text-muted-foreground">/100</span>
            </span>
          ) : (
            <span className="label-mono text-muted-foreground">
              {tr("Warming up · {scored}", { scored: g.scored })}/{MIN_GROUP}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Pqc({
  mlkem,
  mldsa,
  evidence,
}: {
  mlkem: boolean;
  mldsa: boolean;
  evidence: EvidenceLevel | null;
}) {
  const tr = useT();
  if (!mlkem && !mldsa && evidence !== "implemented")
    return <span className="text-muted-foreground">{tr("None found")}</span>;
  const names = [mlkem ? "ML-KEM" : null, mldsa ? "ML-DSA" : null].filter(Boolean).join(" + ");
  return (
    <span>
      {names ? <span className="text-signal">{names}</span> : null}
      {evidence && evidence !== "none" ? (
        <span className="label-mono ml-2 text-muted-foreground">
          {names ? "· " : ""}
          {EVIDENCE_LABEL[evidence]}
        </span>
      ) : null}
    </span>
  );
}

function Curve({ curve }: { curve: CurveWatch }) {
  if (!curve) return null;
  return <span className="label-mono mt-1 block text-warn">{CURVE_WATCH_LABEL[curve]}</span>;
}

function Leaderboard() {
  const tr = useT();
  const { data } = useSuspenseQuery({ ...boardQuery, initialData: Route.useLoaderData() });
  const scanned = data.filter((r) => r.scannedAt !== null);
  const scored = data.filter((r) => r.score !== null);
  const average =
    scored.length >= MIN_GROUP
      ? Math.round(scored.reduce((s, r) => s + (r.score ?? 0), 0) / scored.length)
      : null;
  const ready = scored.filter((r) => (r.score ?? 0) >= 80).length;
  const byLanguage = groupReadiness(data.map((r) => ({ key: r.language, score: r.score })));
  const byKind = groupReadiness(data.map((r) => ({ key: KIND_LABEL[r.kind], score: r.score })));
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const pages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const page = Math.min(search.page ?? 1, pages);
  const offset = (page - 1) * PAGE_SIZE;
  const asc = !!search.asc;
  // Lowest scored first keeps unscanned libraries at the end; rank is always by readiness.
  const ordered = asc ? rankBoard(data, true) : data;
  const shown = ordered.slice(offset, offset + PAGE_SIZE);
  const rankOf = (repo: string) => data.findIndex((r) => r.repo === repo) + 1;
  const listTop = useRef<HTMLHeadingElement>(null);
  const goPage = (p: number) => {
    void navigate({
      search: (prev) => ({ ...prev, page: p === 1 ? undefined : p }),
      resetScroll: false,
    });
    listTop.current?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <Link to="/qday">{tr("Q-Day clock")}</Link>
            <span>{tr("Leaderboard")}</span>
          </Breadcrumbs>
        }
        label={tr("Who is ready for Q-Day")}
        title={tr("Readiness leaderboard")}
        intro={tr(
          "{n} widely used crypto, auth and infrastructure libraries, picked by hand across languages and ranked by Omnivarus's post-quantum scanner. One library is scanned every ten minutes and each is read again weekly.",
          { n: data.length },
        )}
      />
      <div className="card mt-6">
        <p className="card-tab" data-tone="warn">
          {tr("First-pass reading, not a security audit.")}
        </p>
        <p className="px-5 pb-5 pt-3 text-sm text-muted-foreground">
          {tr(
            "The scanner looks for algorithm names in public code and dependency lists. A low score can mean a library supports old algorithms on purpose; a high score does not prove it is used safely.",
          )}{" "}
          <Link to="/qday" className="text-signal underline underline-offset-4">
            {tr("What Q-Day means")}
          </Link>
          . <DocsLink to="qday" />
        </p>
      </div>

      <TileGrid card className="mt-8 grid-cols-2 md:grid-cols-4">
        <Tile label={tr("Libraries scanned")} value={`${scanned.length}/${data.length}`} />
        <Tile
          label={tr("Average reading")}
          info="pqScore"
          pending={average === null}
          value={average}
          tone="signal"
        />
        <Tile
          label={tr("Reading PQC-ready")}
          info="pqReady"
          pending={scored.length === 0}
          value={ready}
          hint={tr("First-pass score of 80 or more")}
        />
        <Tile label={tr("Still in the queue")} value={data.length - scanned.length} tone="muted" />
      </TileGrid>

      <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
        <Panel
          level={2}
          title={tr("Readiness by language")}
          note={tr(
            "Average first-pass reading. A language shows a number once {minGroup} of its libraries have a score.",
            { minGroup: MIN_GROUP },
          )}
        >
          <Groups rows={byLanguage} />
        </Panel>
        <Panel
          level={2}
          title={tr("Readiness by category")}
          note={tr("The same averages, grouped by what the library is for.")}
        >
          <Groups rows={byKind} />
        </Panel>
      </div>

      <h2
        ref={listTop}
        className="label-mono mt-12 scroll-mt-[calc(var(--header-h)+1.5rem)] text-muted-foreground"
      >
        {tr("// Ranked by first-pass reading")}
      </h2>
      <div className={cn(T.bar, "mt-4")}>
        <OrderToggle
          asc={asc}
          labels={["Most ready first", "Least ready first"]}
          onChange={(next) =>
            void navigate({
              search: (prev) => ({ ...prev, asc: next || undefined, page: undefined }),
              resetScroll: false,
            })
          }
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="label-mono text-muted-foreground" aria-live="polite">
          {offset + 1}–{offset + shown.length} {tr("of {length}", { length: data.length })}
        </p>
        <Pager
          page={page}
          pages={pages}
          onPage={goPage}
          label={tr("Leaderboard pages, top")}
          compact
        />
      </div>

      {/* Phone: cards */}
      <ol className="mt-4 grid grid-cols-1 gap-3 md:hidden">
        {shown.map((r) => {
          const rank = rankOf(r.repo);
          const [owner, name] = r.repo.split("/");
          const readyTone = r.scannedAt && (r.score ?? 0) >= 80;
          return (
            <li key={r.repo} className="card row-tap">
              <div className="flex items-center justify-between gap-3">
                <span className="card-tab num" data-tone={readyTone ? "signal" : undefined}>
                  <span className="sr-only">{tr("Rank")} </span>#{String(rank).padStart(2, "0")}
                </span>
                <span className="label-mono min-w-0 break-words px-4 text-end text-muted-foreground">
                  {r.language} · {KIND_LABEL[r.kind]}
                </span>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 pt-3">
                <Link
                  to="/scanner"
                  search={{ repo: r.repo }}
                  className="row-link min-w-0 font-mono text-sm hover:text-signal"
                >
                  <span className="text-muted-foreground">
                    {owner}/<wbr />
                  </span>
                  <span className="break-words font-bold">{name}</span>
                </Link>
                {r.scannedAt ? (
                  <span className={cn("num-display text-2xl", tone(r.score))}>
                    {r.score ?? "—"}
                    <span className="text-xs text-muted-foreground">/100</span>
                  </span>
                ) : (
                  <span className="label-mono text-muted-foreground">{tr("Queued")}</span>
                )}
              </div>
              {r.scannedAt ? (
                <dl className="card-stats mt-3 px-4">
                  <div>
                    <dt className="label-mono text-muted-foreground">{tr("Reading")}</dt>
                    <dd className="mt-0.5 text-xs">{scanGrade(r.score, r.codeSearched)}</dd>
                  </div>
                  <div>
                    <dt className="label-mono text-muted-foreground">{tr("New standards")}</dt>
                    <dd className="mt-0.5 text-xs">
                      <Pqc mlkem={r.mlkem} mldsa={r.mldsa} evidence={r.evidence} />
                    </dd>
                  </div>
                </dl>
              ) : null}
              <div className="card-foot mt-3 px-4 py-2">
                <span className="min-w-0 text-xs">
                  {r.scannedAt ? <Curve curve={r.curve} /> : null}
                </span>
                <span aria-hidden="true" className="btn-cut min-h-11">
                  {tr("Open scan")} <ArrowUpRight className="size-3" />
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Tablet and up: table */}
      <div className="card mt-4 hidden overflow-x-auto md:block">
        <table className={T.table}>
          <caption className="sr-only">{tr("Libraries ranked by post-quantum readiness")}</caption>
          <thead className={T.head}>
            <tr className={T.headRow}>
              <th scope="col" className={`${T.th} w-14`}>
                #
              </th>
              <th scope="col" className={T.th}>
                {tr("Library")}
              </th>
              <th scope="col" className={T.th}>
                {tr("Language")}
              </th>
              <th scope="col" className={`${T.th} hidden lg:table-cell`}>
                {tr("Category")}
              </th>
              <th scope="col" className={T.th}>
                {tr("New standards · evidence")}
              </th>
              <th scope="col" className={T.th}>
                {tr("Reading")}
              </th>
              <th scope="col" className={cn(T.th, "w-[16%]")}>
                {tr("Score · line {n}", { n: 80 })}
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.repo} className={cn(T.row, "row-tap")}>
                <td className={T.rank}>{rank2(rankOf(r.repo))}</td>
                <td className={`${T.td} max-w-[16rem]`}>
                  <Link
                    to="/scanner"
                    search={{ repo: r.repo }}
                    className="row-link block break-words font-mono hover:text-signal"
                  >
                    <span className="text-muted-foreground">{r.repo.split("/")[0]}/</span>
                    <wbr />
                    {r.repo.split("/")[1]}
                  </Link>
                </td>
                <td className={`${T.td} text-muted-foreground`}>{r.language}</td>
                <td className={`${T.td} hidden text-muted-foreground lg:table-cell`}>
                  {KIND_LABEL[r.kind]}
                </td>
                <td className={T.td}>
                  {r.scannedAt ? (
                    <>
                      <Pqc mlkem={r.mlkem} mldsa={r.mldsa} evidence={r.evidence} />
                      <Curve curve={r.curve} />
                    </>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className={`${T.td} text-muted-foreground`}>
                  {r.scannedAt ? scanGrade(r.score, r.codeSearched) : tr("In the queue")}
                </td>
                <td className={T.td}>
                  {r.scannedAt && r.score !== null ? (
                    <span className="flex items-center gap-3">
                      <span className={cn("num-display w-8 text-lg", tone(r.score))}>
                        {r.score}
                      </span>
                      <Meter
                        value={r.score}
                        line={80}
                        label={tr("Score {v} of 100, line at {line}", { v: r.score, line: 80 })}
                      />
                    </span>
                  ) : (
                    <span className="num-display text-lg text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager
        page={page}
        pages={pages}
        onPage={goPage}
        label={tr("Leaderboard pages")}
        className="mt-6"
      />
      <p className="mt-3 text-xs text-muted-foreground">
        {tr(
          'Open a library to see its full scan and migration guide. "—" as a score means the scan found no public-key cryptography to grade. Evidence says how far the proof goes: Mentioned (the names appear in its files) or Implemented (it depends on a post-quantum library). Nothing is Verified yet, because Omnivarus has no independent test source. The 256-bit curve label is a precaution and does not change the score.',
        )}{" "}
        <DocsLink to="evidence-levels" />
      </p>
    </div>
  );
}
