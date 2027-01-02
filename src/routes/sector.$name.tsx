import { RouteError } from "@/components/route-states";
import { Count } from "@/components/count";
import { previewText, shareImage } from "@/lib/feeds";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { EdgeArrows } from "@/components/page-tabs";
import { STRIP_SNAP } from "@/lib/tab-strip";
import { fadeClass, useScrollEdges } from "@/lib/use-edge-fade";

import { Discussion, sectorRoom } from "@/components/community";
import { SectorActivity } from "@/components/sector-activity";
import { SectorNewcomers } from "@/components/sector-newcomers";
import { SectorBuilders } from "@/components/sector-builders";
import { SectorBreadth } from "@/components/sector-breadth";
import { SectorHistory } from "@/components/sector-history";
import { Bars, Breadcrumbs, PageHeader, StateBox, Tile } from "@/components/kit";
import { hueStyle, RepoLine, SectionLabel } from "@/components/repo-bits";
import { SectorRing } from "@/components/sector-icon";
import { sectorHistoryForQuery, sectorQuery } from "@/lib/radar.queries";
import { matchSectorName, SECTOR_NAMES } from "@/lib/sectors";
import { LICENSE_TIERS, licenseTier, fixed1 } from "@/lib/signals";

import { msg, useT, useNum } from "@/i18n";
import { cn } from "@/lib/utils";
export const Route = createFileRoute("/sector/$name")({
  loader: async ({ context, params }) => {
    if (!SECTOR_NAMES.includes(params.name)) {
      // /sector/rust or /sector/ai-agents: send to the sector's real address instead of a dead end.
      const match = matchSectorName(params.name);
      if (match) throw redirect({ to: "/sector/$name", params: { name: match }, statusCode: 301 });
      throw notFound();
    }
    // History is read alongside; if it fails the page still loads and its section shows the error.
    const [sector, history] = await Promise.all([
      context.queryClient.ensureQueryData(sectorQuery(params.name)),
      context.queryClient
        .ensureQueryData(sectorHistoryForQuery(params.name))
        .catch(() => undefined),
    ]);
    return { sector, history };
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

/** Section jump links: a chip row on phones and tablets, a pinned rail on the right on desktop. */
const JUMPS = [
  { id: "breadth", label: msg("Growth spread") },
  { id: "alive", label: msg("Alive or stale") },
  { id: "builders", label: msg("Builders") },
  { id: "newcomers", label: msg("Newcomers") },
  { id: "history", label: msg("Day by day") },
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
  const loaded = Route.useLoaderData();
  const { data } = useSuspenseQuery({ ...sectorQuery(name), initialData: loaded.sector });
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
            <Link to="/sectors">{tr("Sectors")}</Link>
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

      {/* Wide card (card system, 1 Jan 2027): the sector's icon, then its five figures
          with hairlines between them. Labels wrap to different line counts, so each figure sits at
          the bottom of its column and a row of figures reads on one line. */}
      <div className="card card-wide mt-10">
        <div className="flex flex-col gap-5 p-4 sm:p-5 md:flex-row md:items-center">
          <SectorRing sector={name} className="size-12" />
          <dl className="card-stats min-w-0 flex-1 max-md:grid-flow-row max-md:grid-cols-2 max-md:gap-y-4 max-md:[&>:nth-child(odd)]:pl-0 max-md:[&>:nth-child(odd)]:shadow-none [&>div]:flex [&>div]:flex-col [&>div]:px-3 [&>div]:py-0 [&>div>dt]:mb-auto max-md:[&>div:nth-child(odd)]:pl-0 [&>div:first-child]:pl-0">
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
          </dl>
        </div>
      </div>

      <SectorJumpRow />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_12rem] lg:gap-10 xl:gap-12">
        {/* Notes keep a readable line length on wide screens, where the panels can run past 1,000px. */}
        <div className="min-w-0 [&_section_p]:max-w-[75ch]">
          {/* Short panels pair up on wide screens; below that they stack at a readable width. */}
          <div className="min-[90rem]:grid min-[90rem]:grid-cols-2 min-[90rem]:gap-x-10">
            <section
              id="breadth"
              className="mt-12 max-w-4xl scroll-mt-[calc(var(--header-h)+2.375rem)] lg:max-w-none"
            >
              <SectorBreadth breadth={data.breadth} />
            </section>
            <section
              id="alive"
              className="mt-12 max-w-4xl scroll-mt-[calc(var(--header-h)+2.375rem)] lg:max-w-none"
            >
              <SectorActivity activity={data.activity} />
            </section>
            <section
              id="builders"
              className="mt-12 max-w-4xl scroll-mt-[calc(var(--header-h)+2.375rem)] lg:max-w-none"
            >
              <SectorBuilders builders={data.builders} />
            </section>
            <section
              id="newcomers"
              className="mt-12 max-w-4xl scroll-mt-[calc(var(--header-h)+2.375rem)] lg:max-w-none"
            >
              <SectorNewcomers newcomers={data.newcomers} />
            </section>
          </div>

          <section
            id="history"
            className="mt-12 max-w-5xl scroll-mt-[calc(var(--header-h)+2.375rem)] lg:max-w-none"
          >
            <SectorHistory name={name} initial={loaded.history} />
          </section>

          <div className="mt-12 grid grid-cols-1 gap-12 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section id="loudest" className="scroll-mt-[calc(var(--header-h)+2.375rem)]">
              <SectionLabel>{tr("Loudest signals in {name}", { name })}</SectionLabel>
              <div className="card mt-4 divide-y divide-border">
                {top.length === 0 ? (
                  <StateBox className="border-0">{tr("No repos in this band yet.")}</StateBox>
                ) : (
                  top.map((r, i) => <RepoLine key={r.id} repo={r} rank={i + 1} />)
                )}
              </div>
            </section>

            <div className="space-y-12">
              <section id="mix" className="scroll-mt-[calc(var(--header-h)+2.375rem)]">
                <SectionLabel>{tr("Signal mix")}</SectionLabel>
                <div className="card mt-4 p-4">
                  <div
                    className="track flex h-4 overflow-hidden"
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
                </div>
              </section>
              <section id="languages" className="scroll-mt-[calc(var(--header-h)+2.375rem)]">
                <SectionLabel>{tr("Languages")}</SectionLabel>
                <div className="card mt-4 p-4">
                  <Bars
                    hue
                    rows={b.languages.map((l) => ({ label: l.language, count: l.count }))}
                  />
                </div>
              </section>
              <section id="licenses" className="scroll-mt-[calc(var(--header-h)+2.375rem)]">
                <SectionLabel>{tr("License tiers")}</SectionLabel>
                <div className="card mt-4 p-4">
                  <Bars hue rows={tiers} />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {tr("First-pass grouping of declared licenses, not legal advice.")}
                </p>
              </section>
              <section id="topics" className="scroll-mt-[calc(var(--header-h)+2.375rem)]">
                <SectionLabel>{tr("Common topics")}</SectionLabel>
                <ul className="card mt-4 flex flex-wrap gap-1 p-4">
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
          <div
            id="room"
            className="mt-16 max-w-3xl scroll-mt-[calc(var(--header-h)+2.375rem)] lg:max-w-none"
          >
            <Discussion
              room={sectorRoom(name)}
              title={`${name} room`}
              intro={tr(
                "Talk about what is moving in {name}: launches, breakouts, things to watch.",
                {
                  name,
                },
              )}
            />
          </div>
        </div>
        <SectorRail />
      </div>
    </div>
  );
}

/**
 * Phone and tablet section links: one row you swipe sideways, instead of four wrapped rows of
 * chips pushing the first section off the screen. Faded edges and arrows show there is more.
 */
function SectorJumpRow() {
  const tr = useT();
  const strip = useRef<HTMLUListElement>(null);
  const edges = useScrollEdges(strip, null);
  return (
    <nav aria-label={tr("On this page")} className="-mx-4 mt-8 sm:-mx-6 lg:hidden">
      <div className="relative">
        <ul
          ref={strip}
          className={cn(
            "flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:px-6",
            STRIP_SNAP,
            fadeClass(edges),
          )}
        >
          {JUMPS.map((j) => (
            <li key={j.id} className="shrink-0 snap-start">
              <a href={`#${j.id}`} className="chip min-h-11 whitespace-nowrap">
                {tr(j.label)}
              </a>
            </li>
          ))}
        </ul>
        <EdgeArrows edges={edges} />
      </div>
    </nav>
  );
}

/** Desktop rail: pinned section links that mark the part of the page in view. */
function SectorRail() {
  const tr = useT();
  const [active, setActive] = useState<string>(JUMPS[0].id);
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    const els = JUMPS.map((j) => document.getElementById(j.id)).filter(
      (e): e is HTMLElement => e !== null,
    );
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting);
        if (seen.length === 0) return;
        seen.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        setActive(seen[0]?.target.id ?? JUMPS[0].id);
      },
      { rootMargin: "-20% 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return (
    <nav aria-label={tr("On this page")} className="hidden lg:block">
      <div className="sticky top-[calc(var(--header-h)+1.375rem)] mt-12">
        <p className="label-mono text-muted-foreground">{tr("On this page")}</p>
        <ul className="mt-3 border-l border-border">
          {JUMPS.map((j) => (
            <li key={j.id}>
              <a
                href={`#${j.id}`}
                aria-current={active === j.id ? "location" : undefined}
                className={`-ml-px flex min-h-9 items-center border-l-2 pl-3 text-sm transition-colors hover:text-foreground ${
                  active === j.id
                    ? "border-signal text-foreground"
                    : "border-transparent text-muted-foreground"
                }`}
              >
                {tr(j.label)}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
