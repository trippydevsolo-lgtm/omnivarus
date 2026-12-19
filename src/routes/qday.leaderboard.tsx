import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { z } from "zod";

import { Pager } from "@/components/pager";

import {
  DocsLink,
  Breadcrumbs,
  PageHeader,
  Panel,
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
import { pqGrade } from "@/lib/pq";
import { boardQuery } from "@/lib/pq.queries";
import { KIND_LABEL, MIN_GROUP, groupReadiness } from "@/lib/qday";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 25;

export const Route = createFileRoute("/qday/leaderboard")({
  validateSearch: z.object({
    page: z.number().int().min(1).optional().catch(undefined),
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
      { property: "og:title", content: "Q-Day readiness leaderboard — Omnivarus" },
      {
        property: "og:description",
        content:
          "Which open-source libraries already ship ML-KEM and ML-DSA. First-pass readings, not a security audit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Leaderboard,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>The leaderboard could not load. Try again shortly.</RouteError>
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
  return (
    <ul className="border border-border">
      {rows.map((g) => (
        <li
          key={g.key}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0"
        >
          <div className="min-w-0">
            <p className="truncate font-mono text-sm">{g.key}</p>
            <div className="mt-2 h-1 bg-surface" aria-hidden="true">
              {g.average !== null ? (
                <div className="h-1 bg-signal" style={{ width: `${g.average}%` }} />
              ) : null}
            </div>
          </div>
          {g.average !== null ? (
            <span className={cn("num text-lg", tone(g.average))}>
              {g.average}
              <span className="text-xs text-muted-foreground">/100</span>
            </span>
          ) : (
            <span className="label-mono text-muted-foreground">
              Warming up · {g.scored}/{MIN_GROUP}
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
  if (!mlkem && !mldsa && evidence !== "implemented")
    return <span className="text-muted-foreground">None found</span>;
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
  const shown = data.slice(offset, offset + PAGE_SIZE);
  const listTop = useRef<HTMLHeadingElement>(null);
  const goPage = (p: number) => {
    void navigate({ search: { page: p === 1 ? undefined : p }, resetScroll: false });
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
            <Link to="/">Radar</Link>
            <Link to="/qday">Q-Day clock</Link>
            <span>Leaderboard</span>
          </Breadcrumbs>
        }
        label="Who is ready for Q-Day"
        title="Readiness leaderboard"
        intro={`${data.length} widely used crypto, auth and infrastructure libraries, picked by hand across languages and ranked by Omnivarus's post-quantum scanner. One library is scanned every ten minutes and each is read again weekly.`}
      />
      <p className="mt-6 border border-warn/50 p-4 text-sm text-muted-foreground">
        <span className="label-mono text-warn">First-pass reading, not a security audit. </span>
        The scanner looks for algorithm names in public code and dependency lists. A low score can
        mean a library supports old algorithms on purpose; a high score does not prove it is used
        safely.{" "}
        <Link to="/qday" className="text-signal underline underline-offset-4">
          What Q-Day means
        </Link>
        . <DocsLink to="qday" />
      </p>

      <TileGrid className="mt-8 grid-cols-2 md:grid-cols-4">
        <Tile label="Libraries scanned" value={`${scanned.length}/${data.length}`} />
        <Tile
          label="Average reading"
          info="pqScore"
          pending={average === null}
          value={average}
          tone="signal"
        />
        <Tile
          label="Reading PQC-ready"
          info="pqReady"
          pending={scored.length === 0}
          value={ready}
          hint="First-pass score of 80 or more"
        />
        <Tile label="Still in the queue" value={data.length - scanned.length} tone="muted" />
      </TileGrid>

      <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
        <Panel
          level={2}
          title="Readiness by language"
          note={`Average first-pass reading. A language shows a number once ${MIN_GROUP} of its libraries have a score.`}
        >
          <Groups rows={byLanguage} />
        </Panel>
        <Panel
          level={2}
          title="Readiness by category"
          note="The same averages, grouped by what the library is for."
        >
          <Groups rows={byKind} />
        </Panel>
      </div>

      <h2
        ref={listTop}
        className="label-mono mt-12 scroll-mt-[calc(var(--header-h)+1.5rem)] text-signal"
      >
        // Ranked by first-pass reading
        {pages > 1 ? (
          <span className="text-muted-foreground">
            {" "}
            · {offset + 1}–{offset + shown.length} of {data.length}
          </span>
        ) : null}
      </h2>
      <Pager
        page={page}
        pages={pages}
        onPage={goPage}
        label="Leaderboard pages, top"
        className="mt-4"
        compact
      />

      {/* Phone: cards */}
      <ol className="mt-4 grid grid-cols-1 gap-3 md:hidden">
        {shown.map((r, i) => (
          <li key={r.repo} className="row-tap border border-border p-4 hover:border-signal/60">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <Link
                to="/scanner"
                search={{ repo: r.repo }}
                className="row-link min-w-0 hover:text-signal"
              >
                <span className="num mr-2 text-sm text-muted-foreground">
                  {String(offset + i + 1).padStart(2, "0")}
                </span>
                <span className="break-words font-mono text-sm">{r.repo}</span>
              </Link>
              {r.scannedAt ? (
                <span className={cn("num text-xl", tone(r.score))}>{r.score ?? "—"}</span>
              ) : (
                <span className="label-mono text-muted-foreground">Queued</span>
              )}
            </div>
            <p className="label-mono mt-2 text-muted-foreground">
              {r.language} · {KIND_LABEL[r.kind]}
            </p>
            {r.scannedAt ? (
              <p className="row-above mt-2 text-xs">
                {pqGrade(r.score)} · <Pqc mlkem={r.mlkem} mldsa={r.mldsa} evidence={r.evidence} />
                <Curve curve={r.curve} />
              </p>
            ) : null}
          </li>
        ))}
      </ol>

      {/* Tablet and up: table */}
      <div className={`${T.wrap} mt-4 hidden md:block`}>
        <table className={T.table}>
          <caption className="sr-only">Libraries ranked by post-quantum readiness</caption>
          <thead className={T.head}>
            <tr className={T.headRow}>
              <th scope="col" className={`${T.th} w-10`}>
                #
              </th>
              <th scope="col" className={T.th}>
                Library
              </th>
              <th scope="col" className={T.th}>
                Language
              </th>
              <th scope="col" className={`${T.th} hidden lg:table-cell`}>
                Category
              </th>
              <th scope="col" className={T.th}>
                New standards · evidence
              </th>
              <th scope="col" className={T.th}>
                Reading
              </th>
              <th scope="col" className={T.thNum}>
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.repo} className={T.row}>
                <td className={`${T.td} font-mono tabular-nums text-muted-foreground`}>
                  {offset + i + 1}
                </td>
                <td className={`${T.td} max-w-[16rem]`}>
                  <Link
                    to="/scanner"
                    search={{ repo: r.repo }}
                    className="block truncate font-mono hover:text-signal"
                  >
                    {r.repo}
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
                  {r.scannedAt ? pqGrade(r.score) : "In the queue"}
                </td>
                <td className={cn(T.td, "num text-right", tone(r.score))}>
                  {r.scannedAt ? (r.score ?? "—") : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={pages} onPage={goPage} label="Leaderboard pages" className="mt-6" />
      <p className="mt-3 text-xs text-muted-foreground">
        Open a library to see its full scan and migration guide. "—" as a score means the scan found
        no public-key cryptography to grade. Evidence says how far the proof goes: Mentioned (the
        names appear in its files) or Implemented (it depends on a post-quantum library). Nothing is
        Verified yet, because Omnivarus has no independent test source. The 256-bit curve label is a
        precaution and does not change the score. <DocsLink to="evidence-levels" />
      </p>
    </div>
  );
}
