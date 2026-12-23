import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { Breadcrumbs, DocsLink, PageHeader, StateBox } from "@/components/kit";
import { RepoHover, SectorChip, Spark } from "@/components/repo-bits";
import { RouteError } from "@/components/route-states";
import { msg, useT } from "@/i18n";
import { moversQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { formatCompact } from "@/lib/signals";
import { cn } from "@/lib/utils";

const DESCRIPTION =
  "The GitHub repos that gained the most stars in the last 7 days, from Omnivarus's own hourly readings. Measured growth only, never estimates; flagged and adult repos left out.";

const searchSchema = z.object({
  sector: z
    .string()
    .max(60)
    .optional()
    .catch(undefined)
    .transform((s) => (s && SECTOR_NAMES.includes(s) ? s : undefined)),
});

export const Route = createFileRoute("/movers")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ sector: search.sector ?? null }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(moversQuery(deps.sector)),
  head: ({ match }) => {
    const sector = (match.search as { sector?: string }).sector;
    const title = sector
      ? `Weekly movers in ${sector} — Omnivarus`
      : "Weekly movers: most stars gained this week — Omnivarus";
    return {
      meta: [
        { title },
        { name: "description", content: DESCRIPTION },
        { property: "og:title", content: title },
        { property: "og:description", content: DESCRIPTION },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(sector ? [{ name: "robots", content: "noindex, follow" }] : []),
      ],
    };
  },
  component: MoversPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("Weekly movers could not load. Try again shortly.")}</RouteError>
  ),
});

const fmt = (n: number) => n.toLocaleString("en-US");
const day = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function MoversPage() {
  const tr = useT();
  const { sector } = Route.useSearch();
  const { data } = useSuspenseQuery(moversQuery(sector ?? null));
  const at = new Date(data.at).getTime();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Weekly movers")}</span>
          </Breadcrumbs>
        }
        label={tr("{from} to {to} · from our own readings", {
          from: day(at - 7 * 86_400_000),
          to: day(at),
        })}
        title={tr("Weekly movers")}
        intro={tr(
          "The repos that gained the most stars in the last 7 days. Every number comes from readings Omnivarus took itself; a repo whose week isn't fully measured yet is left out rather than estimated. Flagged and adult-content repos never show, and community boosts don't count.",
        )}
      >
        <p className="mt-3">
          <DocsLink to="movers">{tr("How movers are counted / what they don't tell you")}</DocsLink>
        </p>
      </PageHeader>

      <nav aria-label={tr("Filter by sector")} className="mt-8">
        <ul className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <li>
            <Link
              to="/movers"
              search={{}}
              activeOptions={{ includeSearch: true, exact: true }}
              aria-current={!sector ? "page" : undefined}
              className={cn(
                "chip min-h-9 shrink-0 whitespace-nowrap",
                !sector && "border-signal text-signal",
              )}
            >
              {tr("All sectors")}
            </Link>
          </li>
          {data.sectors.map((s) => (
            <li key={s.sector}>
              <Link
                to="/movers"
                search={{ sector: s.sector }}
                activeOptions={{ includeSearch: true }}
                aria-current={sector === s.sector ? "page" : undefined}
                className={cn(
                  "chip min-h-9 shrink-0 whitespace-nowrap",
                  sector === s.sector && "border-signal text-signal",
                )}
              >
                {s.sector} <span className="text-foreground">{s.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6 border border-border">
        {data.movers.length === 0 ? (
          <StateBox className="border-0">
            {tr("No measured gains in this sector this week yet.")}
          </StateBox>
        ) : (
          <ol aria-label={tr("Weekly movers")}>
            {data.movers.map((r, i) => (
              <li
                key={r.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-background px-4 py-3 last:border-b-0 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]"
              >
                <span className="num w-7 text-lg text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <RepoHover repo={r}>
                  <Link
                    to="/repo/$owner/$name"
                    params={{ owner: r.owner, name: r.name }}
                    className="group min-w-0"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {r.avatar_url ? (
                        <img
                          src={`${r.avatar_url}&s=48`}
                          alt=""
                          width={20}
                          height={20}
                          loading="lazy"
                          className="size-5 shrink-0"
                        />
                      ) : null}
                      <span className="truncate font-mono text-sm group-hover:text-signal">
                        <span className="text-muted-foreground max-sm:sr-only">{r.owner}/</span>
                        {r.name}
                      </span>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      {r.sector ? <SectorChip sector={r.sector} /> : null}
                      <span className="label-mono text-muted-foreground">
                        ★ {formatCompact(r.starsWeekAgo)} → {formatCompact(r.stars)}
                      </span>
                    </span>
                  </Link>
                </RepoHover>
                <span className="hidden sm:block">
                  <Spark points={r.spark} />
                </span>
                <span className="flex flex-col items-end gap-1 text-right">
                  <span className="num text-base text-signal">+{fmt(r.gain7d)} ★</span>
                  <span className="label-mono text-muted-foreground">
                    +{r.v7d >= 100 ? Math.round(r.v7d) : r.v7d.toFixed(1)}%
                  </span>
                  {r.callN ? (
                    <Link
                      to="/calls/$n"
                      params={{ n: String(r.callN) }}
                      className="label-mono border border-signal/50 px-1.5 text-signal hover:bg-signal/10"
                    >
                      {tr("Called #{n}", { n: r.callN })}
                    </Link>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <p className="label-mono mt-3 text-muted-foreground">
        {tr(
          "Top {count} of {measured} repos with a measured gain this week · refreshed every few minutes",
          {
            count: data.movers.length,
            measured: fmt(data.measured),
          },
        )}
      </p>
    </div>
  );
}
