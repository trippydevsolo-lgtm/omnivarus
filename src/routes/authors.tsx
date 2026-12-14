import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Breadcrumbs, PageHeader, StateBox, T } from "@/components/kit";
import { SectorChip } from "@/components/repo-bits";
import { authorsQuery } from "@/lib/radar.queries";
import { formatCompact } from "@/lib/signals";

export const Route = createFileRoute("/authors")({
  loader: ({ context }) => context.queryClient.ensureQueryData(authorsQuery),
  head: () => ({
    meta: [
      { title: "Trending authors — FirstBlip" },
      { name: "description", content: "The people and organisations whose open-source repositories carry the most momentum right now." },
      { property: "og:title", content: "Trending authors — FirstBlip" },
      { property: "og:description", content: "Builders ranked by the combined momentum of their repositories." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Authors,
  errorComponent: () => (
    <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6"><StateBox kind="error">Authors could not load. Try again shortly.</StateBox></div>
  ),
  notFoundComponent: () => null,
});

function Authors() {
  const { data } = useSuspenseQuery({ ...authorsQuery, initialData: Route.useLoaderData() });
  const podium = data.slice(0, 3);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={<Breadcrumbs><Link to="/">Radar</Link><span>Authors</span></Breadcrumbs>}
        label="The builders behind the code"
        title="Trending authors"
        intro="People and organisations ranked by the combined momentum of their tracked repositories. One runaway repo can put an author on top; several steady ones can too."
      />

      {data.length === 0 ? (
        <StateBox className="mt-10">No authors catalogued yet.</StateBox>
      ) : (
        <>
          <ol className="mt-10 grid grid-cols-1 border-l border-t border-border md:grid-cols-3">
            {podium.map((a, i) => (
              <li key={a.owner} className="border-b border-r border-border bg-surface p-6">
                <p className="font-display text-5xl font-black text-outline">{String(i + 1).padStart(2, "0")}</p>
                <div className="mt-4 flex min-w-0 items-center gap-3">
                  {a.avatar_url ? <img src={`${a.avatar_url}&s=128`} alt="" width={56} height={56} className="size-14 shrink-0 border border-border" /> : null}
                  <div className="min-w-0">
                    <Link to="/author/$login" params={{ login: a.owner }} className="block truncate font-display text-xl font-bold hover:text-signal">
                      {a.owner}
                    </Link>
                    <SectorChip sector={a.top_sector} />
                  </div>
                </div>
                <p className="num mt-4 text-3xl text-signal">{a.momentum.toFixed(1)}</p>
                <p className="label-mono text-muted-foreground">combined momentum · {a.repos} {a.repos === 1 ? "repo" : "repos"}</p>
              </li>
            ))}
          </ol>

          {/* Phone: cards */}
          <ol className="mt-6 grid grid-cols-1 gap-3 md:hidden">
            {data.map((a, i) => (
              <li key={a.owner} className="border border-border bg-background p-4">
                <Link to="/author/$login" params={{ login: a.owner }} className="flex min-w-0 items-center gap-2 hover:text-signal">
                  <span className="num text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  {a.avatar_url ? <img src={`${a.avatar_url}&s=48`} alt="" width={20} height={20} loading="lazy" className="size-5 shrink-0" /> : null}
                  <span className="truncate font-mono text-sm">{a.owner}</span>
                </Link>
                <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-border pt-3">
                  <div><dt className="label-mono text-muted-foreground">Repos</dt><dd className="font-mono text-sm tabular-nums">{a.repos}</dd></div>
                  <div><dt className="label-mono text-muted-foreground">Stars</dt><dd className="font-mono text-sm tabular-nums">{formatCompact(a.stars)}</dd></div>
                  <div><dt className="label-mono text-muted-foreground">Momentum</dt><dd className="num text-sm">{a.momentum.toFixed(1)}</dd></div>
                </dl>
                <Link to="/repo/$owner/$name" params={{ owner: a.owner, name: a.top_repo }} className="label-mono mt-3 block truncate text-muted-foreground hover:text-signal">
                  Loudest: {a.top_repo}
                </Link>
              </li>
            ))}
          </ol>

          {/* Tablet and up: table */}
          <div className={`${T.wrap} mt-6 hidden md:block`}>
            <table className={T.table}>
              <thead className={T.head}>
                <tr className={T.headRow}>
                  <th scope="col" className={`${T.th} w-10`}>#</th>
                  <th scope="col" className={T.th}>Author</th>
                  <th scope="col" className={T.th}>Loudest repo</th>
                  <th scope="col" className={T.thNum}>Repos</th>
                  <th scope="col" className={T.thNum}>Stars</th>
                  <th scope="col" className={T.thNum}>Momentum</th>
                </tr>
              </thead>
              <tbody>
                {data.map((a, i) => (
                  <tr key={a.owner} className={T.row}>
                    <td className={`${T.td} font-mono tabular-nums text-muted-foreground`}>{i + 1}</td>
                    <td className={`${T.td} max-w-[14rem]`}>
                      <Link to="/author/$login" params={{ login: a.owner }} className="flex min-w-0 items-center gap-2 hover:text-signal">
                        {a.avatar_url ? <img src={`${a.avatar_url}&s=48`} alt="" width={20} height={20} loading="lazy" className="size-5 shrink-0" /> : null}
                        <span className="truncate font-mono">{a.owner}</span>
                      </Link>
                    </td>
                    <td className={`${T.td} max-w-[14rem]`}>
                      <Link to="/repo/$owner/$name" params={{ owner: a.owner, name: a.top_repo }} className="block truncate font-mono text-muted-foreground hover:text-signal">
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
    </div>
  );
}
