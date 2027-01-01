// /calls/evidence: every repo with early evidence on file (Hacker News posts, notable stargazers),
// 20 a page. Page, sort and filters live in the URL, so Back and shared links keep the view.
// Stored rows only. The evidence feeds two Early Signal parts; this page itself changes nothing.
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { createFileRoute, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { z } from "zod";

import { CallsShell } from "@/components/calls-shell";
import { DocsLink, StateBox } from "@/components/kit";
import { Pager } from "@/components/pager";
import { RouteError } from "@/components/route-states";
import {
  EVIDENCE_HAS,
  EVIDENCE_HAS_LABELS,
  EVIDENCE_MAX_PAGE,
  EVIDENCE_PAGE_SIZE,
  EVIDENCE_SORTS,
  EVIDENCE_SORT_LABELS,
  type EvidenceQuery,
} from "@/lib/evidence-list";
import { getEvidencePage } from "@/lib/evidence.functions";
import type { EvidenceRow } from "@/lib/evidence.server";
import { shareImage, previewText } from "@/lib/feeds";
import { callsQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";

import { msg, useNum, useT, useTimeAgo } from "@/i18n";

const searchSchema = z.object({
  // A page past the end goes to the last page the server has, not back to page 1.
  page: z
    .number()
    .int()
    .min(1)
    .transform((n) => Math.min(n, EVIDENCE_MAX_PAGE))
    .optional()
    .catch(undefined),
  sort: z.enum(EVIDENCE_SORTS).optional().catch(undefined),
  has: z.enum(EVIDENCE_HAS).optional().catch(undefined),
  sector: z.string().max(60).optional().catch(undefined),
});

type Search = z.infer<typeof searchSchema>;

const toQuery = (s: Search): EvidenceQuery => ({
  page: s.page ?? 1,
  sort: s.sort ?? "newest",
  has: s.has,
  sector: s.sector && SECTOR_NAMES.includes(s.sector) ? s.sector : undefined,
});

const evidenceQuery = (q: EvidenceQuery) =>
  queryOptions({
    queryKey: ["radar", "evidence", q.sort, q.has ?? "any", q.sector ?? "all", q.page],
    queryFn: () => getEvidencePage({ data: q }),
    staleTime: 5 * 60_000,
  });

export const Route = createFileRoute("/calls_/evidence")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => toQuery(search),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData({ ...callsQuery, revalidateIfStale: true }),
      context.queryClient.ensureQueryData(evidenceQuery(deps)),
    ]),
  head: () => ({
    meta: [
      { title: "Early evidence — Called it — Omnivarus" },
      {
        name: "description",
        content:
          "Every repo with early evidence on file: Hacker News posts and notable stargazers, gathered while scores warm up. Sort, filter and page through it.",
      },
      { property: "og:title", content: previewText("Early evidence — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "Hacker News posts and notable stargazers found while Early Signal scores warm up.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage("/api/public/og/calls", "Omnivarus Calls: public track record"),
    ],
  }),
  component: EvidencePage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The early evidence list could not load. Try again shortly.")}
    </RouteError>
  ),
});

function EvidencePage() {
  const tr = useT();
  const num = useNum();
  const ids = useId();
  const search = Route.useSearch();
  const q = toQuery(search);
  const navigate = useNavigate({ from: Route.fullPath });
  const [callsInit, evidenceInit] = Route.useLoaderData();
  const { data: calls } = useSuspenseQuery({ ...callsQuery, initialData: callsInit });
  // The loader reruns when page, sort or filters change, so its data is always for this view.
  const { data } = useSuspenseQuery({ ...evidenceQuery(q), initialData: evidenceInit });
  const loading = useRouterState({ select: (st) => st.status === "pending" });

  const set = (next: Partial<Search>, keepPage = false) =>
    void navigate({
      search: (prev) => {
        const merged = { ...prev, ...next, ...(keepPage ? {} : { page: undefined }) };
        return {
          page: merged.page && merged.page > 1 ? merged.page : undefined,
          sort: merged.sort && merged.sort !== "newest" ? merged.sort : undefined,
          has: merged.has || undefined,
          sector: merged.sector || undefined,
        };
      },
      resetScroll: false,
    });
  const go = (p: number) => {
    set({ page: p }, true);
    document.getElementById("evidence-list")?.scrollIntoView({ block: "start" });
  };
  const filtered = Boolean(q.has || q.sector);
  // "Checked 3h ago" needs the visitor's clock, so it appears after the page loads (no hydration mismatch).
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  return (
    <CallsShell data={calls} tab="evidence">
      <section aria-labelledby="evidence-heading">
        <h2 id="evidence-heading" className="display-md uppercase">
          {tr("Early evidence")}
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          {tr(
            "While a repo's Early Signal warms up, Omnivarus looks for outside signs that people have noticed it: Hacker News posts about it, and well-known developers among its stargazers. About ten repos are checked an hour. These are two of the six Early Signal parts (10 and 15 of its 100 points) and count towards confidence, but evidence alone never makes a Call.",
          )}
        </p>
        <p className="mt-2">
          <DocsLink to="early-signal">{tr("How evidence feeds confidence")}</DocsLink>
        </p>

        <div
          id="evidence-list"
          className="mt-6 grid scroll-mt-[calc(var(--header-h)+5.375rem)] grid-cols-2 gap-2 sm:grid-cols-3"
        >
          <label className="flex flex-col gap-1">
            <span className="label-mono text-muted-foreground">{tr("Sort")}</span>
            <select
              id={`${ids}-sort`}
              value={q.sort}
              onChange={(e) => set({ sort: e.target.value as EvidenceQuery["sort"] })}
              className="field label-mono min-h-11 px-2 text-foreground md:min-h-9"
            >
              {EVIDENCE_SORTS.map((k) => (
                <option key={k} value={k}>
                  {tr(EVIDENCE_SORT_LABELS[k])}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="label-mono text-muted-foreground">{tr("Evidence")}</span>
            <select
              id={`${ids}-has`}
              value={q.has ?? ""}
              onChange={(e) => set({ has: (e.target.value || undefined) as Search["has"] })}
              className="field label-mono min-h-11 px-2 text-foreground md:min-h-9"
            >
              <option value="">{tr(EVIDENCE_HAS_LABELS.any)}</option>
              {EVIDENCE_HAS.map((k) => (
                <option key={k} value={k}>
                  {tr(EVIDENCE_HAS_LABELS[k])}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
            <span className="label-mono text-muted-foreground">{tr("Sector")}</span>
            <select
              id={`${ids}-sector`}
              value={q.sector ?? ""}
              onChange={(e) => set({ sector: e.target.value || undefined })}
              className="field label-mono min-h-11 px-2 text-foreground md:min-h-9"
            >
              <option value="">{tr("All sectors")}</option>
              {SECTOR_NAMES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!data ? (
          <StateBox kind="loading" className="mt-4">
            {tr("Loading the evidence list…")}
          </StateBox>
        ) : data.total === 0 ? (
          <StateBox className="mt-4">
            {filtered ? (
              <>
                {tr("No repo matches these filters yet.")}{" "}
                <Link
                  to="/calls/evidence"
                  className="text-signal underline underline-offset-4"
                  resetScroll={false}
                >
                  {tr("Clear filters")}
                </Link>
              </>
            ) : (
              tr("Gathering — the first findings appear within a few hours.")
            )}
          </StateBox>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="label-mono text-muted-foreground" aria-live="polite">
                {tr("{from}–{to} of {total}", {
                  from: num((data.page - 1) * EVIDENCE_PAGE_SIZE + 1),
                  to: num((data.page - 1) * EVIDENCE_PAGE_SIZE + data.rows.length),
                  total: num(data.total),
                })}
              </p>
              <Pager
                page={data.page}
                pages={data.pages}
                onPage={go}
                label={tr("Early evidence pages, top")}
                compact
              />
            </div>
            <ol
              className={`mt-3 grid grid-cols-1 gap-3 transition-opacity lg:grid-cols-2 ${loading ? "opacity-60" : ""}`}
            >
              {data.rows.map((r) => (
                <EvidenceLine key={r.id} r={r} now={now} />
              ))}
            </ol>
            <Pager
              className="mt-6"
              page={data.page}
              pages={data.pages}
              onPage={go}
              label={tr("Early evidence pages")}
            />
          </>
        )}
      </section>
    </CallsShell>
  );
}

function EvidenceLine({ r, now }: { r: EvidenceRow; now: number | null }) {
  const tr = useT();
  const num = useNum();
  const ago = useTimeAgo();
  const hn = r.ext?.hn;
  const notable = r.ext?.notable?.count ?? 0;
  const ready = r.early_score !== null && (r.early_days ?? 0) >= 7;
  return (
    <li className="min-w-0" data-testid="evidence-card">
      <article className="card row-tap h-full">
        <span className="flex h-6 items-start gap-1">
          <span className="card-tab" data-tone={ready ? "signal" : undefined}>
            {ready ? tr("Early Signal {score}", { score: r.early_score ?? 0 }) : tr("Warming up")}
          </span>
        </span>
        <div className="px-4 pt-3">
          <Link
            to="/repo/$owner/$name"
            params={{ owner: r.owner, name: r.name }}
            className="row-link block min-w-0 break-words font-mono text-sm hover:text-signal"
          >
            <span className="text-muted-foreground">{r.owner}/</span>
            <wbr />
            {r.name}
          </Link>
          {hn?.top_title ? (
            <span className="mt-1 block break-words text-sm text-muted-foreground">
              “{hn.top_title}”
            </span>
          ) : null}
        </div>
        <dl className="card-stats mt-4 px-4 pb-4">
          <div>
            <dt className="label-mono text-muted-foreground">{tr("HN points")}</dt>
            <dd className={`num-display mt-1 text-xl ${hn && hn.points > 0 ? "text-signal" : ""}`}>
              {hn && hn.points > 0 ? num(hn.points) : "—"}
            </dd>
          </div>
          <div>
            <dt className="label-mono text-muted-foreground">{tr("Notable stargazers")}</dt>
            <dd className="num-display mt-1 text-xl">{notable > 0 ? num(notable) : "—"}</dd>
          </div>
        </dl>
        <div className="card-foot px-4 py-3">
          <span className="label-mono min-w-0 text-muted-foreground">
            {[
              r.sector,
              r.ext_at && now !== null ? tr("Checked {when}", { when: ago(r.ext_at, now) }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <span className="btn-cut" aria-hidden="true">
            {tr("Open")} <ArrowUpRight className="size-3" />
          </span>
        </div>
      </article>
    </li>
  );
}
