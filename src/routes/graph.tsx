import { RouteError } from "@/components/route-states";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Breadcrumbs, PageHeader, Panel, StateBox } from "@/components/kit";
import { GRAPH_H, GRAPH_W, graphPositions } from "@/lib/builders";
import { graphQuery } from "@/lib/radar.queries";
import { cn } from "@/lib/utils";

import { msg, useT } from "@/i18n";
export const Route = createFileRoute("/graph")({
  loader: ({ context }) => context.queryClient.ensureQueryData(graphQuery),
  head: () => ({
    meta: [
      { title: "Builder graph — Omnivarus" },
      {
        name: "description",
        content:
          "Who builds with whom: an interactive map of open-source builders and the repositories that share them.",
      },
      { property: "og:title", content: "Builder graph — Omnivarus" },
      {
        property: "og:description",
        content: "An interactive map of builders and the repositories that share them.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GraphPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The builder graph could not load. Try again shortly.")}
    </RouteError>
  ),
  notFoundComponent: () => null,
});

const W = GRAPH_W;
const H = GRAPH_H;

function GraphPage() {
  const tr = useT();
  const { data } = useSuspenseQuery({ ...graphQuery, initialData: Route.useLoaderData() });
  const [active, setActive] = useState<string | null>(null);

  const model = useMemo(() => {
    const links = data.links.map((l) => [`b:${l.login}`, `r:${l.repo_id}`] as [string, string]);
    const near = new Map<string, Set<string>>();
    for (const [a, b] of links) {
      near.set(a, (near.get(a) ?? new Set([a])).add(b));
      near.set(b, (near.get(b) ?? new Set([b])).add(a));
    }
    const repoById = new Map(data.repos.map((r) => [r.id, r]));
    const byBuilder = data.builders.map((b) => ({
      ...b,
      list: data.links
        .filter((l) => l.login === b.login)
        .flatMap((l) => repoById.get(l.repo_id) ?? []),
    }));
    const shared = data.repos
      .map((r) => ({
        repo: r,
        people: data.links.filter((l) => l.repo_id === r.id).map((l) => l.login),
      }))
      .filter((s) => s.people.length >= 2)
      .sort((a, b) => b.people.length - a.people.length);
    // Positions come from the server; work them out here only if an older answer lacks them.
    const given = data.pos && Object.keys(data.pos).length > 0 ? data.pos : graphPositions(data);
    const pos = new Map(Object.entries(given).map(([id, [x, y]]) => [id, { x, y }]));
    return { pos, links, near, byBuilder, shared };
  }, [data]);

  const [allShared, setAllShared] = useState(false);
  const [allBuilders, setAllBuilders] = useState(false);
  const lit = active ? (model.near.get(active) ?? new Set([active])) : null;
  const dim = (id: string) => (lit && !lit.has(id) ? "opacity-20" : "opacity-100");
  const hover = (id: string) => ({
    onMouseEnter: () => setActive(id),
    onMouseLeave: () => setActive(null),
    onFocus: () => setActive(id),
    onBlur: () => setActive(null),
  });

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <Link to="/authors">{tr("Builders")}</Link>
            <span>{tr("Graph")}</span>
          </Breadcrumbs>
        }
        label={tr("Who builds with whom")}
        title={tr("Builder graph")}
        intro={tr(
          "Circles are builders, squares are repositories, and a line means that builder committed there in the last 90 days. Point at a node to light up its connections; click it to open the builder or the dossier.",
        )}
      />

      {data.builders.length === 0 ? (
        <StateBox kind="warming" className="mt-10">
          {tr(
            "Warming up. The graph fills in as Omnivarus reads each tracked repo's recent commits, a few repos every hour.",
          )}
        </StateBox>
      ) : (
        <>
          <div
            className="relative mt-10 overflow-x-auto border border-border bg-background"
            tabIndex={0}
            role="region"
            aria-label={tr("Builder graph, scrolls sideways on small screens")}
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-auto w-full min-w-[720px]"
              role="group"
              aria-label={tr("{builders} builders and {repos} repositories", {
                builders: data.builders.length,
                repos: data.repos.length,
              })}
            >
              {model.links.map(([a, b]) => {
                const p = model.pos.get(a);
                const q = model.pos.get(b);
                if (!p || !q) return null;
                const on = active !== null && (a === active || b === active);
                return (
                  <line
                    key={`${a}|${b}`}
                    x1={p.x}
                    y1={p.y}
                    x2={q.x}
                    y2={q.y}
                    className={cn(
                      "transition-opacity",
                      on ? "stroke-signal" : "stroke-border",
                      lit && !on ? "opacity-20" : "opacity-100",
                    )}
                    strokeWidth={on ? 1.5 : 1}
                  />
                );
              })}
              {data.repos.map((r) => {
                const id = `r:${r.id}`;
                const p = model.pos.get(id);
                if (!p) return null;
                return (
                  <Link
                    key={id}
                    to="/repo/$owner/$name"
                    params={{ owner: r.owner, name: r.name }}
                    aria-label={tr("Repository {fullName}", { fullName: r.full_name })}
                    className={cn("transition-opacity", dim(id))}
                    {...hover(id)}
                  >
                    <rect x={p.x - 20} y={p.y - 20} width={40} height={40} fill="transparent" />
                    <rect
                      x={p.x - 5}
                      y={p.y - 5}
                      width={10}
                      height={10}
                      className="fill-background stroke-ice"
                      strokeWidth={1.5}
                    />
                    {lit?.has(id) ? (
                      <text
                        x={p.x + 9}
                        y={p.y + 4}
                        className="fill-muted-foreground font-mono text-[11px]"
                      >
                        {r.name}
                      </text>
                    ) : null}
                  </Link>
                );
              })}
              {data.builders.map((b) => {
                const id = `b:${b.login}`;
                const p = model.pos.get(id);
                if (!p) return null;
                const radius = 5 + Math.min(b.repos, 6) * 1.5;
                return (
                  <Link
                    key={id}
                    to="/author/$login"
                    params={{ login: b.login }}
                    aria-label={
                      b.repos === 1
                        ? tr("Builder {login}, 1 repository", { login: b.login })
                        : tr("Builder {login}, {count} repositories", {
                            login: b.login,
                            count: b.repos,
                          })
                    }
                    className={cn("transition-opacity", dim(id))}
                    {...hover(id)}
                  >
                    <circle cx={p.x} cy={p.y} r={22} fill="transparent" />
                    <circle cx={p.x} cy={p.y} r={radius} className="fill-signal" />
                    <text
                      x={p.x}
                      y={p.y - radius - 5}
                      textAnchor="middle"
                      className="fill-foreground font-mono text-[11px]"
                    >
                      {b.login}
                    </text>
                  </Link>
                );
              })}
            </svg>
          </div>
          <p className="label-mono mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-signal" aria-hidden="true" />{" "}
              {tr("Builder (bigger = more repos)")}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 border border-ice" aria-hidden="true" /> {tr("Repository")}
            </span>
            <span>
              {tr("Showing the {length} most connected builders Omnivarus has read so far.", {
                length: data.builders.length,
              })}
            </span>
          </p>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <Panel
              level={2}
              title={tr("Repos that share builders")}
              info="sharedBuilders"
              note={tr("Two or more of the builders above committed to each of these.")}
            >
              {model.shared.length === 0 ? (
                <StateBox kind="warming">
                  {tr("No shared builders found yet. More appear as more repos are read.")}
                </StateBox>
              ) : (
                <ul className="border border-border">
                  {(allShared ? model.shared : model.shared.slice(0, TOP)).map((s) => (
                    <li
                      key={s.repo.id}
                      className="row-tap border-b border-border p-3 last:border-b-0 hover:bg-surface/60"
                    >
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner: s.repo.owner, name: s.repo.name }}
                        className="row-link block truncate py-1 font-mono text-sm hover:text-signal"
                      >
                        {s.repo.full_name}
                      </Link>
                      <div className="row-above">
                        <Chips
                          items={s.people.map((login) => ({
                            key: login,
                            label: login,
                            link: { to: "/author/$login", params: { login } },
                          }))}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <ShowAll
                total={model.shared.length}
                open={allShared}
                onToggle={() => setAllShared((v) => !v)}
                what="repos"
              />
            </Panel>
            <Panel
              level={2}
              title={tr("Builders and where they commit")}
              note={tr("The same connections as a list, for phones and screen readers.")}
            >
              <ul className="border border-border">
                {(allBuilders ? model.byBuilder : model.byBuilder.slice(0, TOP)).map((b) => (
                  <li key={b.login} className="border-b border-border p-3 last:border-b-0">
                    <Link
                      to="/author/$login"
                      params={{ login: b.login }}
                      className="inline-flex min-h-11 items-center font-mono text-sm text-signal hover:underline md:min-h-0"
                    >
                      {b.login}
                    </Link>
                    <Chips
                      items={b.list.map((r) => ({
                        key: String(r.id),
                        label: r.full_name,
                        link: {
                          to: "/repo/$owner/$name",
                          params: { owner: r.owner, name: r.name },
                        },
                      }))}
                    />
                  </li>
                ))}
              </ul>
              <ShowAll
                total={model.byBuilder.length}
                open={allBuilders}
                onToggle={() => setAllBuilders((v) => !v)}
                what="builders"
              />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

/** Lists on this page show the top 10 first. */
const TOP = 10;
/** Links per row before "+N more". */
const CHIPS = 6;

type ChipLink =
  | { to: "/author/$login"; params: { login: string } }
  | { to: "/repo/$owner/$name"; params: { owner: string; name: string } };

/** A row's builder or repo links as tap-sized chips, the first few shown and the rest behind "+N more". */
function Chips({ items }: { items: { key: string; label: string; link: ChipLink }[] }) {
  const tr = useT();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, CHIPS);
  const chip =
    "inline-flex min-h-11 max-w-full items-center border border-border px-2.5 font-mono text-xs text-muted-foreground hover:border-signal hover:text-signal md:min-h-8";
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {shown.map((it) => (
        <li key={it.key} className="min-w-0 max-w-full">
          {it.link.to === "/author/$login" ? (
            <Link to={it.link.to} params={it.link.params} className={chip}>
              <span className="truncate">{it.label}</span>
            </Link>
          ) : (
            <Link to={it.link.to} params={it.link.params} className={chip}>
              <span className="truncate">{it.label}</span>
            </Link>
          )}
        </li>
      ))}
      {items.length > CHIPS ? (
        <li>
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            className={cn(chip, "text-signal")}
            aria-expanded={all}
          >
            {all ? tr("Show fewer") : `+${items.length - CHIPS} more`}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

function ShowAll({
  total,
  open,
  onToggle,
  what,
}: {
  total: number;
  open: boolean;
  onToggle: () => void;
  what: string;
}) {
  const tr = useT();
  if (total <= TOP) return null;
  return (
    <button type="button" className="btn-ghost mt-3" aria-expanded={open} onClick={onToggle}>
      {open
        ? tr("Show the top {top} only", { top: TOP })
        : tr("Show all {total} {what}", { total, what })}
    </button>
  );
}
