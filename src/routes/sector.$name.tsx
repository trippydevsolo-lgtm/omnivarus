import { RouteError } from "@/components/route-states";
import { Count } from "@/components/count";
import { previewText, shareImage } from "@/lib/feeds";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { Discussion, sectorRoom } from "@/components/community";
import { SectorActivity } from "@/components/sector-activity";
import { SectorNewcomers } from "@/components/sector-newcomers";
import { SectorBuilders } from "@/components/sector-builders";
import { SectorBreadth } from "@/components/sector-breadth";
import { Bars, Breadcrumbs, PageHeader, StateBox, Tile, TileGrid } from "@/components/kit";
import { hueStyle, RepoLine, SectionLabel } from "@/components/repo-bits";
import { sectorQuery } from "@/lib/radar.queries";
import { matchSectorName, SECTOR_NAMES } from "@/lib/sectors";
import { LICENSE_TIERS, licenseTier, fixed1 } from "@/lib/signals";

import { msg, useT, useNum } from "@/i18n";
export const Route = createFileRoute("/sector/$name")({
  loader: ({ context, params }) => {
    if (!SECTOR_NAMES.includes(params.name)) {
      // /sector/rust or /sector/ai-agents: send to the sector's real address instead of a dead end.
      const match = matchSectorName(params.name);
      if (match) throw redirect({ to: "/sector/$name", params: { name: match }, statusCode: 301 });
      throw notFound();
    }
    return context.queryClient.ensureQueryData(sectorQuery(params.name));
  },
  head: ({ params }) => ({
    meta: [
      { title: `${params.name} — sector breakdown · Omnivarus` },
      {
        name: "description",
        content: `Momentum, languages, licenses and the loudest repositories in the ${params.name} sector of open source.`,
      },
      { property: "og:title", content: previewText(`${params.name} sector — Omnivarus`) },
      {
        property: "og:description",
        content: previewText(`What is accelerating in ${params.name} right now.`),
      },
      { property: "og:type", content: "website" },
      ...shareImage(
        `/api/public/og/sector/${encodeURIComponent(params.name)}`,
        `${params.name} sector on Omnivarus`,
      ),
    ],
  }),
  component: SectorPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("This sector could not load. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: function NotFound() {
    const tr = useT();
    return (
      <div className="mx-auto max-w-3xl px-6 py-24">
        <p className="label-mono text-hot">{tr("Unknown band")}</p>
        <h1 className="display-lg mt-2">{tr("That sector isn't on the radar")}</h1>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/" className="btn-line">
            {tr("Back to the radar")}
          </Link>
          <Link to="/screener" className="btn-ghost">
            {tr("Browse every sector in the Screener")}
          </Link>
        </div>
      </div>
    );
  },
});

/** Section jump links for phones, where the page is one long column. */
const JUMPS = [
  { id: "breadth", label: msg("Growth spread") },
  { id: "alive", label: msg("Alive or stale") },
  { id: "builders", label: msg("Builders") },
  { id: "newcomers", label: msg("Newcomers") },
  { id: "loudest", label: msg("Loudest repos") },
  { id: "mix", label: msg("Signal mix") },
  { id: "languages", label: msg("Languages") },
  { id: "licenses", label: msg("License tiers") },
  { id: "topics", label: msg("Common topics") },
  { id: "room", label: msg("Discussion") },
] as const;

function SectorPage() {
  const num = useNum();
  const tr = useT();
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
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Sectors")}</span>
            <span>{name}</span>
          </Breadcrumbs>
        }
        label={tr("Sector breakdown · {idx} of {sectorNames}", {
          idx: idx + 1,
          sectorNames: SECTOR_NAMES.length,
        })}
        title={<span className="hue-text">{name}</span>}
      />
      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          to="/screener"
          search={{ sector: name }}
          className="label-mono inline-flex items-center gap-2 bg-signal px-4 py-2 font-bold text-primary-foreground"
        >
          {tr("Open in screener")} <ArrowUpRight className="size-3.5" />
        </Link>
        <Link
          to="/sector/$name"
          params={{ name: prev }}
          className="btn-ghost"
          aria-label={tr("Previous sector: {name}", { name: prev })}
        >
          ← <span className="text-muted-foreground">{tr("Prev")}</span> {prev}
        </Link>
        <Link
          to="/sector/$name"
          params={{ name: next }}
          className="btn-ghost"
          aria-label={tr("Next sector: {name}", { name: next })}
        >
          <span className="text-muted-foreground">{tr("Next")}</span> {next} →
        </Link>
      </div>

      <TileGrid className="mt-10 grid-cols-2 md:grid-cols-5">
        <Tile label={tr("Repos tracked")} value={num(b.repos)} />
        <Tile label={tr("Total stars")} value={<Count n={b.stars} />} />
        <Tile label={tr("Total forks")} value={<Count n={b.forks} />} />
        <Tile
          label={tr("Median momentum")}
          info="avgMomentum"
          value={b.median_momentum === null ? "—" : fixed1(b.median_momentum)}
          pending={b.repos > 0 && (b.median_momentum ?? 0) < 0.05}
        />
        <Tile label={tr("Launched < 30 days")} value={num(b.fresh)} />
      </TileGrid>

      <nav aria-label={tr("On this page")} className="mt-8 md:hidden">
        <ul className="flex flex-wrap gap-1.5">
          {JUMPS.map((j) => (
            <li key={j.id}>
              <a href={`#${j.id}`} className="chip min-h-11">
                {tr(j.label)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="breadth" className="mt-12 max-w-4xl scroll-mt-32">
        <SectorBreadth breadth={data.breadth} />
      </section>

      <section id="alive" className="mt-12 max-w-4xl scroll-mt-32">
        <SectorActivity activity={data.activity} />
      </section>

      <section id="builders" className="mt-12 max-w-4xl scroll-mt-32">
        <SectorBuilders builders={data.builders} />
      </section>
      <section id="newcomers" className="mt-12 max-w-4xl scroll-mt-32">
        <SectorNewcomers newcomers={data.newcomers} />
      </section>

      <div className="mt-12 grid grid-cols-1 gap-12 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section id="loudest" className="scroll-mt-32">
          <SectionLabel>{tr("Loudest signals in {name}", { name })}</SectionLabel>
          <div className="panel mt-4">
            {top.length === 0 ? (
              <StateBox className="border-0">{tr("No repos in this band yet.")}</StateBox>
            ) : (
              top.map((r, i) => <RepoLine key={r.id} repo={r} rank={i + 1} />)
            )}
          </div>
        </section>

        <div className="space-y-12">
          <section id="mix" className="scroll-mt-32">
            <SectionLabel>{tr("Signal mix")}</SectionLabel>
            <div
              className="track mt-4 flex h-4 overflow-hidden"
              role="img"
              aria-label={`${b.breakouts} breakout, ${b.climbing} climbing, ${steady} steady`}
            >
              <span className="bg-hot" style={{ flexGrow: b.breakouts }} />
              <span className="bg-signal" style={{ flexGrow: b.climbing }} />
              <span className="bg-muted" style={{ flexGrow: steady }} />
            </div>
            <p className="label-mono mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              <span className="text-hot">
                {tr("{breakouts} breakout", { breakouts: b.breakouts })}
              </span>
              <span className="text-signal">
                {tr("{climbing} climbing", { climbing: b.climbing })}
              </span>
              <span>{tr("{steady} steady", { steady })}</span>
            </p>
          </section>
          <section id="languages" className="scroll-mt-32">
            <SectionLabel>{tr("Languages")}</SectionLabel>
            <div className="mt-4">
              <Bars hue rows={b.languages.map((l) => ({ label: l.language, count: l.count }))} />
            </div>
          </section>
          <section id="licenses" className="scroll-mt-32">
            <SectionLabel>{tr("License tiers")}</SectionLabel>
            <div className="mt-4">
              <Bars hue rows={tiers} />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {tr("First-pass grouping of declared licenses, not legal advice.")}
            </p>
          </section>
          <section id="topics" className="scroll-mt-32">
            <SectionLabel>{tr("Common topics")}</SectionLabel>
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
      <div id="room" className="mt-16 max-w-3xl scroll-mt-32">
        <Discussion
          room={sectorRoom(name)}
          title={`${name} room`}
          intro={tr("Talk about what is moving in {name}: launches, breakouts, things to watch.", {
            name,
          })}
        />
      </div>
    </div>
  );
}
