import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { z } from "zod";

import { FollowButton } from "@/components/follow-button";
import { FollowersBoard } from "@/components/followers-board";
import { Breadcrumbs, PageHeader, Panel, StateBox, T } from "@/components/kit";
import { SectorChip } from "@/components/repo-bits";
import { RISING_RATIO } from "@/lib/builders";
import { authorsQuery, buildersQuery, followersQuery } from "@/lib/radar.queries";
import { formatCompact } from "@/lib/signals";

export const Route = createFileRoute("/authors")({
  validateSearch: z.object({ tab: z.string().optional() }),
  loader: async ({ context }) => {
    const [authors, builders, follows] = await Promise.all([
      context.queryClient.ensureQueryData(authorsQuery),
      context.queryClient.ensureQueryData(buildersQuery),
      context.queryClient.ensureQueryData(followersQuery),
    ]);
    return { authors, builders, follows };
  },
  head: () => ({
    meta: [
      { title: "Builders — FirstBlip" },
      {
        name: "description",
        content:
          "The people and organisations whose open-source repositories carry the most momentum right now.",
      },
      { property: "og:title", content: "Builders — FirstBlip" },
      {
        property: "og:description",
        content: "Builders ranked by the combined momentum of their repositories.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Authors,
  errorComponent: () => (
    <div className="mx-auto max-w-[100rem] px-4 py-24 sm:px-6">
      <StateBox kind="error">Authors could not load. Try again shortly.</StateBox>
    </div>
  ),
  notFoundComponent: () => null,
});

function Authors() {
  const loaded = Route.useLoaderData();
  const { data } = useSuspenseQuery({ ...authorsQuery, initialData: loaded.authors });
  const { data: builders } = useSuspenseQuery({ ...buildersQuery, initialData: loaded.builders });
  const { data: follows } = useSuspenseQuery({ ...followersQuery, initialData: loaded.follows });
  const tab = Route.useSearch().tab === "followers" ? "followers" : "momentum";
  const podium = data.slice(0, 3);
  const tabClass = (on: boolean) =>
    `label-mono -mb-px inline-flex min-h-11 items-center border-b-2 px-4 ${on ? "border-signal text-signal" : "border-transparent text-foreground/80 hover:text-signal"}`;
  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">Radar</Link>
            <span>Builders</span>
          </Breadcrumbs>
        }
        label="The builders behind the code"
        title="Builders"
        intro="People and organisations ranked by the combined momentum of their tracked repositories. One runaway repo can put an author on top; several steady ones can too."
      >
        <Link to="/graph" className="btn-line mt-6">
          Open the builder graph
        </Link>
      </PageHeader>

      <nav aria-label="Builders views" className="mt-8 flex border-b border-border">
        <Link
          to="/authors"
          search={{}}
          resetScroll={false}
          aria-current={tab === "momentum" ? "page" : undefined}
          className={tabClass(tab === "momentum")}
        >
          Momentum
        </Link>
        <Link
          to="/authors"
          search={{ tab: "followers" }}
          resetScroll={false}
          aria-current={tab === "followers" ? "page" : undefined}
          className={tabClass(tab === "followers")}
        >
          Followers trending
        </Link>
      </nav>

      {tab === "followers" ? (
        <div className="mt-10">
          <FollowersBoard rows={follows} />
        </div>
      ) : (
        <>
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <Panel
              title="Rising builders"
              info="risingBuilder"
              note={`A builder is rising when their newest repo gains stars at least ${RISING_RATIO}× faster than the middle of their older tracked repos.`}
            >
              {builders.rising.length === 0 ? (
                <StateBox>
                  No builder's newest repo is outrunning their own history right now.
                </StateBox>
              ) : (
                <ul className="border border-border">
                  {builders.rising.map((r) => (
                    <li
                      key={r.owner}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <Link
                          to="/author/$login"
                          params={{ login: r.owner }}
                          className="flex min-w-0 items-center gap-2 hover:text-signal"
                        >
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
                          <span className="truncate font-mono text-sm">{r.owner}</span>
                        </Link>
                        <Link
                          to="/repo/$owner/$name"
                          params={{ owner: r.owner, name: r.name }}
                          className="mt-1 block truncate text-xs text-muted-foreground hover:text-signal"
                        >
                          Newest: {r.name} · {r.rate.toFixed(1)} stars/day vs {r.median.toFixed(1)}{" "}
                          usual
                        </Link>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="num text-lg text-signal">×{r.ratio.toFixed(1)}</span>
                        <FollowButton login={r.owner} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel
              title="Builder moves"
              note="A builder with 1,000+ followers starting a repo under 30 days old, or making their first commits to an existing one. Moves count toward that repo's Early Signal."
            >
              {builders.moves.length === 0 ? (
                <StateBox kind="warming">
                  Warming up. Moves show here as FirstBlip reads each repo's recent commits, a few
                  repos every hour.
                </StateBox>
              ) : (
                <ul className="border border-border">
                  {builders.moves.map((m) => (
                    <li
                      key={`${m.login}/${m.repo.full_name}`}
                      className="border-b border-border p-3 last:border-b-0"
                    >
                      <p className="min-w-0 break-words text-sm">
                        <Link
                          to="/author/$login"
                          params={{ login: m.login }}
                          className="font-mono text-signal hover:underline"
                        >
                          {m.login}
                        </Link>{" "}
                        {m.move}{" "}
                        <Link
                          to="/repo/$owner/$name"
                          params={{ owner: m.repo.owner, name: m.repo.name }}
                          className="font-mono underline underline-offset-4 hover:text-signal"
                        >
                          {m.repo.full_name}
                        </Link>
                      </p>
                      <p className="label-mono mt-1 text-muted-foreground">
                        {m.followers !== null ? `${formatCompact(m.followers)} followers · ` : ""}
                        seen {m.moved_at.slice(0, 10)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <h2 className="label-mono mt-12 text-signal">// Ranked by combined momentum</h2>

          {data.length === 0 ? (
            <StateBox className="mt-10">No authors catalogued yet.</StateBox>
          ) : (
            <>
              <ol className="mt-10 grid grid-cols-1 border-l border-t border-border md:grid-cols-3">
                {podium.map((a, i) => (
                  <li key={a.owner} className="border-b border-r border-border bg-surface p-6">
                    <p className="font-display text-5xl font-black text-outline">
                      {String(i + 1).padStart(2, "0")}
                    </p>
                    <div className="mt-4 flex min-w-0 items-center gap-3">
                      {a.avatar_url ? (
                        <img
                          src={`${a.avatar_url}&s=128`}
                          alt=""
                          width={56}
                          height={56}
                          className="size-14 shrink-0 border border-border"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <Link
                          to="/author/$login"
                          params={{ login: a.owner }}
                          className="block truncate font-display text-xl font-bold hover:text-signal"
                        >
                          {a.owner}
                        </Link>
                        <SectorChip sector={a.top_sector} />
                      </div>
                    </div>
                    <p className="num mt-4 text-3xl text-signal">{a.momentum.toFixed(1)}</p>
                    <p className="label-mono text-muted-foreground">
                      combined momentum · {a.repos} {a.repos === 1 ? "repo" : "repos"}
                    </p>
                  </li>
                ))}
              </ol>

              {/* Phone: cards */}
              <ol className="mt-6 grid grid-cols-1 gap-3 md:hidden">
                {data.map((a, i) => (
                  <li key={a.owner} className="border border-border bg-background p-4">
                    <Link
                      to="/author/$login"
                      params={{ login: a.owner }}
                      className="flex min-w-0 items-center gap-2 hover:text-signal"
                    >
                      <span className="num text-sm text-muted-foreground">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {a.avatar_url ? (
                        <img
                          src={`${a.avatar_url}&s=48`}
                          alt=""
                          width={20}
                          height={20}
                          loading="lazy"
                          className="size-5 shrink-0"
                        />
                      ) : null}
                      <span className="truncate font-mono text-sm">{a.owner}</span>
                    </Link>
                    <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-border pt-3">
                      <div>
                        <dt className="label-mono text-muted-foreground">Repos</dt>
                        <dd className="font-mono text-sm tabular-nums">{a.repos}</dd>
                      </div>
                      <div>
                        <dt className="label-mono text-muted-foreground">Stars</dt>
                        <dd className="font-mono text-sm tabular-nums">{formatCompact(a.stars)}</dd>
                      </div>
                      <div>
                        <dt className="label-mono text-muted-foreground">Momentum</dt>
                        <dd className="num text-sm">{a.momentum.toFixed(1)}</dd>
                      </div>
                    </dl>
                    <Link
                      to="/repo/$owner/$name"
                      params={{ owner: a.owner, name: a.top_repo }}
                      className="label-mono mt-3 block truncate text-muted-foreground hover:text-signal"
                    >
                      Loudest: {a.top_repo}
                    </Link>
                  </li>
                ))}
              </ol>

              {/* Tablet and up: table */}
              <div className={`${T.wrap} mt-6 hidden md:block`}>
                <table className={T.table}>
                  <caption className="sr-only">
                    Builders with their loudest repo, repo count, stars and momentum
                  </caption>
                  <thead className={T.head}>
                    <tr className={T.headRow}>
                      <th scope="col" className={`${T.th} w-10`}>
                        #
                      </th>
                      <th scope="col" className={T.th}>
                        Author
                      </th>
                      <th scope="col" className={T.th}>
                        Loudest repo
                      </th>
                      <th scope="col" className={T.thNum}>
                        Repos
                      </th>
                      <th scope="col" className={T.thNum}>
                        Stars
                      </th>
                      <th scope="col" className={T.thNum}>
                        Momentum
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((a, i) => (
                      <tr key={a.owner} className={T.row}>
                        <td className={`${T.td} font-mono tabular-nums text-muted-foreground`}>
                          {i + 1}
                        </td>
                        <td className={`${T.td} max-w-[14rem]`}>
                          <Link
                            to="/author/$login"
                            params={{ login: a.owner }}
                            className="flex min-w-0 items-center gap-2 hover:text-signal"
                          >
                            {a.avatar_url ? (
                              <img
                                src={`${a.avatar_url}&s=48`}
                                alt=""
                                width={20}
                                height={20}
                                loading="lazy"
                                className="size-5 shrink-0"
                              />
                            ) : null}
                            <span className="truncate font-mono">{a.owner}</span>
                          </Link>
                        </td>
                        <td className={`${T.td} max-w-[14rem]`}>
                          <Link
                            to="/repo/$owner/$name"
                            params={{ owner: a.owner, name: a.top_repo }}
                            className="block truncate font-mono text-muted-foreground hover:text-signal"
                          >
                            {a.top_repo}
                          </Link>
                        </td>
                        <td className={T.tdNum}>{a.repos}</td>
                        <td className={T.tdNum}>{formatCompact(a.stars)}</td>
                        <td className={`${T.td} num text-right`}>{a.momentum.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
