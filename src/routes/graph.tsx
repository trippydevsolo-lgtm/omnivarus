import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Breadcrumbs, PageHeader, Panel, StateBox } from "@/components/kit";
import { layoutGraph } from "@/lib/builders";
import { graphQuery } from "@/lib/radar.queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/graph")({
  loader: ({ context }) => context.queryClient.ensureQueryData(graphQuery),
  head: () => ({
    meta: [
      { title: "Builder graph — FirstBlip" },
      {
        name: "description",
        content:
          "Who builds with whom: an interactive map of open-source builders and the repositories that share them.",
      },
      { property: "og:title", content: "Builder graph — FirstBlip" },
      {
        property: "og:description",
        content: "An interactive map of builders and the repositories that share them.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GraphPage,
  errorComponent: () => (
    <div className="mx-auto max-w-[100rem] px-4 py-24 sm:px-6">
      <StateBox kind="error">The builder graph could not load. Try again shortly.</StateBox>
    </div>
  ),
  notFoundComponent: () => null,
});

const W = 1000;
const H = 640;

function GraphPage() {
  const { data } = useSuspenseQuery({ ...graphQuery, initialData: Route.useLoaderData() });
  const [active, setActive] = useState<string | null>(null);

  const model = useMemo(() => {
    const ids = [
      ...data.builders.map((b) => `b:${b.login}`),
      ...data.repos.map((r) => `r:${r.id}`),
    ];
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
    return { pos: layoutGraph(ids, links, W, H), links, near, byBuilder, shared };
  }, [data]);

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
            <Link to="/">Radar</Link>
            <Link to="/authors">Builders</Link>
            <span>Graph</span>
          </Breadcrumbs>
        }
        label="Who builds with whom"
        title="Builder graph"
        intro="Circles are builders, squares are repositories, and a line means that builder committed there in the last 90 days. Point at a node to light up its connections; click it to open the builder or the dossier."
      />

      {data.builders.length === 0 ? (
        <StateBox kind="warming" className="mt-10">
          Warming up. The graph fills in as FirstBlip reads each tracked repo's recent commits, a
          few repos every hour.
        </StateBox>
      ) : (
        <>
          <div
            className="relative mt-10 overflow-x-auto border border-border bg-background"
            tabIndex={0}
            role="region"
            aria-label="Builder graph, scrolls sideways on small screens"
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-auto w-full min-w-[720px]"
              role="group"
              aria-label={`${data.builders.length} builders and ${data.repos.length} repositories`}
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
                    aria-label={`Repository ${r.full_name}`}
                    className={cn("transition-opacity", dim(id))}
                    {...hover(id)}
                  >
                    <rect x={p.x - 14} y={p.y - 14} width={28} height={28} fill="transparent" />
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
                    aria-label={`Builder ${b.login}, ${b.repos} ${b.repos === 1 ? "repository" : "repositories"}`}
                    className={cn("transition-opacity", dim(id))}
                    {...hover(id)}
                  >
                    <circle cx={p.x} cy={p.y} r={16} fill="transparent" />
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
              <span className="size-2.5 rounded-full bg-signal" aria-hidden="true" /> Builder
              (bigger = more repos)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 border border-ice" aria-hidden="true" /> Repository
            </span>
            <span>
              Showing the {data.builders.length} most connected builders FirstBlip has read so far.
            </span>
          </p>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <Panel
              title="Repos that share builders"
              info="sharedBuilders"
              note="Two or more of the builders above committed to each of these."
            >
              {model.shared.length === 0 ? (
                <StateBox kind="warming">
                  No shared builders found yet. More appear as more repos are read.
                </StateBox>
              ) : (
                <ul className="border border-border">
                  {model.shared.slice(0, 20).map((s) => (
                    <li key={s.repo.id} className="border-b border-border p-3 last:border-b-0">
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner: s.repo.owner, name: s.repo.name }}
                        className="block truncate font-mono text-sm hover:text-signal"
                      >
                        {s.repo.full_name}
                      </Link>
                      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {s.people.map((login) => (
                          <Link
                            key={login}
                            to="/author/$login"
                            params={{ login }}
                            className="underline underline-offset-4 hover:text-signal"
                          >
                            {login}
                          </Link>
                        ))}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel
              title="Builders and where they commit"
              note="The same connections as a list, for phones and screen readers."
            >
              <ul className="border border-border">
                {model.byBuilder.map((b) => (
                  <li key={b.login} className="border-b border-border p-3 last:border-b-0">
                    <Link
                      to="/author/$login"
                      params={{ login: b.login }}
                      className="font-mono text-sm text-signal hover:underline"
                    >
                      {b.login}
                    </Link>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {b.list.map((r) => (
                        <Link
                          key={r.id}
                          to="/repo/$owner/$name"
                          params={{ owner: r.owner, name: r.name }}
                          className="underline underline-offset-4 hover:text-signal"
                        >
                          {r.full_name}
                        </Link>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
