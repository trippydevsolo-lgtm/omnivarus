import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { Discussion, sectorRoom } from "@/components/community";
import { Bars, Breadcrumbs, PageHeader, StateBox, Tile, TileGrid } from "@/components/kit";
import { hueStyle, RepoLine, SectionLabel } from "@/components/repo-bits";
import { sectorQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { formatCompact, LICENSE_TIERS, licenseTier } from "@/lib/signals";

export const Route = createFileRoute("/sector/$name")({
  loader: ({ context, params }) => {
    if (!SECTOR_NAMES.includes(params.name)) throw notFound();
    return context.queryClient.ensureQueryData(sectorQuery(params.name));
  },
  head: ({ params }) => ({
    meta: [
      { title: `${params.name} — sector breakdown · FirstBlip` },
      {
        name: "description",
        content: `Momentum, languages, licenses and the loudest repositories in the ${params.name} sector of open source.`,
      },
      { property: "og:title", content: `${params.name} sector — FirstBlip` },
      { property: "og:description", content: `What is accelerating in ${params.name} right now.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SectorPage,
  errorComponent: () => (
    <div className="mx-auto max-w-[100rem] px-4 py-24 sm:px-6">
      <StateBox kind="error">This sector could not load. Try again shortly.</StateBox>
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-3xl px-6 py-24">
      <p className="label-mono text-hot">Unknown band</p>
      <h1 className="mt-2 font-display text-3xl font-bold">That sector isn't on the radar</h1>
      <Link
        to="/"
        className="label-mono mt-6 inline-block border border-signal px-4 py-2 text-signal"
      >
        Back to the radar
      </Link>
    </div>
  ),
});

function SectorPage() {
  const { name } = Route.useParams();
  const { data } = useSuspenseQuery({ ...sectorQuery(name), initialData: Route.useLoaderData() });
  const { breakdown: b, top } = data;
  const steady = Math.max(0, b.repos - b.breakouts - b.climbing);
  const tiers = LICENSE_TIERS.map((tier) => ({
    label: tier,
    count: b.licenses
      .filter((l) => licenseTier(l.license === "NONE" ? null : l.license) === tier)
      .reduce((s, l) => s + l.count, 0),
  }));
  const idx = SECTOR_NAMES.indexOf(name);
  const prev = SECTOR_NAMES[(idx - 1 + SECTOR_NAMES.length) % SECTOR_NAMES.length] ?? name;
  const next = SECTOR_NAMES[(idx + 1) % SECTOR_NAMES.length] ?? name;

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6" style={hueStyle(name)}>
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">Radar</Link>
            <span>Sectors</span>
            <span>{name}</span>
          </Breadcrumbs>
        }
        label={`Sector breakdown · ${idx + 1} of ${SECTOR_NAMES.length}`}
        title={<span className="hue-text">{name}</span>}
      />
      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          to="/screener"
          search={{ sector: name }}
          className="label-mono inline-flex items-center gap-2 bg-signal px-4 py-2 font-bold text-primary-foreground"
        >
          Open in screener <ArrowUpRight className="size-3.5" />
        </Link>
        <Link to="/sector/$name" params={{ name: prev }} className="btn-ghost">
          ← {prev}
        </Link>
        <Link to="/sector/$name" params={{ name: next }} className="btn-ghost">
          {next} →
        </Link>
      </div>

      <TileGrid className="mt-10 grid-cols-2 md:grid-cols-5">
        <Tile label="Repos tracked" value={b.repos.toLocaleString("en-US")} />
        <Tile label="Total stars" value={formatCompact(b.stars)} />
        <Tile label="Total forks" value={formatCompact(b.forks)} />
        <Tile
          label="Avg momentum"
          info="avgMomentum"
          value={b.avg_momentum.toFixed(1)}
          pending={b.repos > 0 && b.avg_momentum < 0.05}
        />
        <Tile label="Launched < 30 days" value={b.fresh} />
      </TileGrid>

      <div className="mt-12 grid grid-cols-1 gap-12 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <SectionLabel>Loudest signals in {name}</SectionLabel>
          <div className="mt-4 border border-border">
            {top.length === 0 ? (
              <StateBox className="border-0">No contacts in this band yet.</StateBox>
            ) : (
              top.map((r, i) => <RepoLine key={r.id} repo={r} rank={i + 1} />)
            )}
          </div>
        </section>

        <div className="space-y-12">
          <section>
            <SectionLabel>Signal mix</SectionLabel>
            <div
              className="mt-4 flex h-4 overflow-hidden border border-border"
              role="img"
              aria-label={`${b.breakouts} breakout, ${b.climbing} climbing, ${steady} steady`}
            >
              <span className="bg-hot" style={{ flexGrow: b.breakouts }} />
              <span className="bg-signal" style={{ flexGrow: b.climbing }} />
              <span className="bg-muted" style={{ flexGrow: steady }} />
            </div>
            <p className="label-mono mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              <span className="text-hot">{b.breakouts} breakout</span>
              <span className="text-signal">{b.climbing} climbing</span>
              <span>{steady} steady</span>
            </p>
          </section>
          <section>
            <SectionLabel>Languages</SectionLabel>
            <div className="mt-4">
              <Bars hue rows={b.languages.map((l) => ({ label: l.language, count: l.count }))} />
            </div>
          </section>
          <section>
            <SectionLabel>License tiers</SectionLabel>
            <div className="mt-4">
              <Bars hue rows={tiers} />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              First-pass grouping of declared licenses, not legal advice.
            </p>
          </section>
          <section>
            <SectionLabel>Common topics</SectionLabel>
            <ul className="mt-4 flex flex-wrap gap-1">
              {b.topics.map((t) => (
                <li key={t.topic}>
                  <Link to="/screener" search={{ q: t.topic }} className="chip">
                    #{t.topic} <span className="text-foreground">{t.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <div className="mt-16 max-w-3xl">
        <Discussion
          room={sectorRoom(name)}
          title={`${name} room`}
          intro={`Talk about what is moving in ${name}: launches, breakouts, things to watch.`}
        />
      </div>
    </div>
  );
}
