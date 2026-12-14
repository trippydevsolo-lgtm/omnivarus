import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { FollowButton } from "@/components/follow-button";
import { Breadcrumbs, PageHeader, Panel, StateBox, Tile, TileGrid } from "@/components/kit";
import { followerTrend } from "@/lib/builders";
import { followersQuery } from "@/lib/radar.queries";
import { formatCompact } from "@/lib/signals";

export const Route = createFileRoute("/followers")({
  loader: ({ context }) => context.queryClient.ensureQueryData(followersQuery),
  head: () => ({
    meta: [
      { title: "Followers trending — FirstBlip" },
      { name: "description", content: "Open-source builders ranked by how many GitHub followers they gained recently." },
      { property: "og:title", content: "Followers trending — FirstBlip" },
      { property: "og:description", content: "Builders gaining GitHub followers fastest, from FirstBlip's own readings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Followers,
  errorComponent: () => (
    <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6"><StateBox kind="error">Follower trends could not load. Try again shortly.</StateBox></div>
  ),
  notFoundComponent: () => null,
});

function Row({ login, rank, children }: { login: string; rank: number; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border p-3 last:border-b-0">
      <Link to="/author/$login" params={{ login }} className="flex min-w-0 items-center gap-3 hover:text-signal">
        <span className="num w-6 shrink-0 text-sm text-muted-foreground">{String(rank).padStart(2, "0")}</span>
        <img src={`https://github.com/${login}.png?size=64`} alt="" width={28} height={28} loading="lazy" className="size-7 shrink-0 border border-border" />
        <span className="truncate font-mono text-sm">{login}</span>
      </Link>
      <div className="flex items-center gap-3">{children}<FollowButton login={login} /></div>
    </li>
  );
}

function Followers() {
  const { data } = useSuspenseQuery({ ...followersQuery, initialData: Route.useLoaderData() });
  const t = followerTrend(data);
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={<Breadcrumbs><Link to="/">Radar</Link><Link to="/authors">Builders</Link><span>Followers trending</span></Breadcrumbs>}
        label="Who people are starting to follow"
        title="Followers trending"
        intro="Builders ranked by GitHub followers gained over the last 30 days, from FirstBlip's own daily readings. A builder appears once FirstBlip has read them on two different days."
      />
      <TileGrid className="mt-8 grid-cols-1 sm:grid-cols-3">
        <Tile label="Builders read" value={data.length >= 200 ? "200+" : data.length} />
        <Tile label="With a measured change" pending={t.trending.length === 0} value={t.trending.length} tone="signal" />
        <Tile label="Days of readings" value={t.span + 1} hint="Up to 30 are compared" />
      </TileGrid>

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-2">
        <Panel title="Gaining followers" note="Followers gained between a builder's first and latest reading in the last 30 days.">
          {t.trending.length === 0 ? (
            <StateBox kind="warming">Warming up. Follower counts were first read today; growth shows once builders have been read again on a later day.</StateBox>
          ) : (
            <ol className="border border-border">
              {t.trending.slice(0, 40).map((r, i) => (
                <Row key={r.login} login={r.login} rank={i + 1}>
                  <span className="text-right">
                    <span className="num block text-lg text-signal">+{formatCompact(r.gain)}</span>
                    <span className="label-mono text-muted-foreground">in {r.days} {r.days === 1 ? "day" : "days"} · {formatCompact(r.followers)} now</span>
                  </span>
                </Row>
              ))}
            </ol>
          )}
        </Panel>
        <Panel title="Most followed so far" note="The builders with the most followers among those FirstBlip has read. This is size, not growth.">
          {t.top.length === 0 ? (
            <StateBox kind="warming">No builders read yet.</StateBox>
          ) : (
            <ol className="border border-border">
              {t.top.slice(0, 40).map((r, i) => (
                <Row key={r.login} login={r.login} rank={i + 1}><span className="num text-lg">{formatCompact(r.followers)}</span></Row>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
