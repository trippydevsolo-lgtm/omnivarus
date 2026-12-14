import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { SectionLabel, SectorChip } from "@/components/repo-bits";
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
    <p className="label-mono mx-auto max-w-7xl px-6 py-24 text-warn">Authors could not load. Try again shortly.</p>
  ),
  notFoundComponent: () => null,
});

function Authors() {
  const { data } = useSuspenseQuery({ ...authorsQuery, initialData: Route.useLoaderData() });
  const podium = data.slice(0, 3);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <SectionLabel>The builders behind the code</SectionLabel>
      <h1 className="mt-2 font-display text-4xl font-black uppercase sm:text-6xl">Trending authors</h1>
      <p className="mt-4 max-w-2xl text-muted-foreground">
        People and organisations ranked by the combined momentum of their tracked repositories. One runaway repo can
        put an author on top; several steady ones can too.
      </p>

      {data.length === 0 ? (
        <p className="label-mono mt-10 text-muted-foreground">No authors catalogued yet.</p>
      ) : (
        <>
          <ol className="mt-10 grid grid-cols-1 gap-px border border-border bg-border md:grid-cols-3">
            {podium.map((a, i) => (
              <li key={a.owner} className="bg-surface p-6">
                <p className="font-display text-5xl font-black text-outline">{String(i + 1).padStart(2, "0")}</p>
                <div className="mt-4 flex min-w-0 items-center gap-3">
                  {a.avatar_url ? <img src={`${a.avatar_url}&s=128`} alt="" width={56} height={56} className="size-14 shrink-0 border border-border" /> : null}
                  <div className="min-w-0">
                    <a href={`https://github.com/${a.owner}`} target="_blank" rel="noreferrer" className="block truncate font-display text-xl font-bold hover:text-signal">
                      {a.owner}
                    </a>
                    <SectorChip sector={a.top_sector} />
                  </div>
                </div>
                <p className="mt-4 font-display text-3xl font-bold tabular-nums text-hot">{a.momentum.toFixed(1)}</p>
                <p className="label-mono text-muted-foreground">combined momentum · {a.repos} {a.repos === 1 ? "repo" : "repos"}</p>
              </li>
            ))}
          </ol>

          <div className="relative mt-6 overflow-x-auto border border-border">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-surface">
                <tr className="border-b border-border">
                  <th scope="col" className="label-mono w-10 px-3 py-3 text-left text-muted-foreground">#</th>
                  <th scope="col" className="label-mono px-3 py-3 text-left text-muted-foreground">Author</th>
                  <th scope="col" className="label-mono px-3 py-3 text-left text-muted-foreground">Loudest repo</th>
                  <th scope="col" className="label-mono px-3 py-3 text-right text-muted-foreground">Repos</th>
                  <th scope="col" className="label-mono px-3 py-3 text-right text-muted-foreground">Stars</th>
                  <th scope="col" className="label-mono px-3 py-3 text-right text-muted-foreground">Momentum</th>
                </tr>
              </thead>
              <tbody>
                {data.map((a, i) => (
                  <tr key={a.owner} className="border-b border-border last:border-b-0 hover:bg-accent/50">
                    <td className="px-3 py-3 font-mono tabular-nums text-muted-foreground">{i + 1}</td>
                    <td className="max-w-[14rem] px-3 py-3">
                      <Link to="/screener" search={{ q: `${a.owner}/` }} className="flex min-w-0 items-center gap-2 hover:text-signal">
                        {a.avatar_url ? <img src={`${a.avatar_url}&s=48`} alt="" width={20} height={20} loading="lazy" className="size-5 shrink-0" /> : null}
                        <span className="truncate font-mono">{a.owner}</span>
                      </Link>
                    </td>
                    <td className="max-w-[14rem] px-3 py-3">
                      <Link to="/repo/$owner/$name" params={{ owner: a.owner, name: a.top_repo }} className="block truncate font-mono text-muted-foreground hover:text-signal">
                        {a.top_repo}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{a.repos}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{formatCompact(a.stars)}</td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular-nums">{a.momentum.toFixed(1)}</td>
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
