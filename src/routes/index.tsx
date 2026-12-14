import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Search, Swords } from "lucide-react";

import heroImage from "@/assets/hero-monolith.jpg";
import { openPalette } from "@/components/command-palette";
import { RadarScope } from "@/components/radar-scope";
import { hueStyle, RepoLine, SectionLabel, Velocity } from "@/components/repo-bits";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { overviewQuery } from "@/lib/radar.queries";
import { SECTOR_NAMES } from "@/lib/sectors";
import { formatCompact, LICENSE_TIERS, licenseTier } from "@/lib/signals";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(overviewQuery),
  head: () => ({
    meta: [
      { title: "FirstBlip — see open-source breakouts before they trend" },
      {
        name: "description",
        content:
          "A live radar for open source. FirstBlip sweeps 20 developer sectors on GitHub, measures star velocity and ranks the repos gaining momentum right now.",
      },
      { property: "og:title", content: "FirstBlip — see open-source breakouts before they trend" },
      {
        property: "og:description",
        content: "A live radar for open source: 20 sectors, measured momentum, zero noise.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: () => (
    <p className="label-mono mx-auto max-w-7xl px-6 py-24 text-warn">Telemetry is unavailable. Try again shortly.</p>
  ),
  notFoundComponent: () => null,
});

const PIPELINE = [
  ["Discover", "Find candidates", "Sweep 20 sectors for fresh launches and established giants."],
  ["Ingest", "Fetch live data", "Pull stars, forks, topics and licenses straight from GitHub."],
  ["Snapshot", "Record metrics", "Store timestamped counts so growth is measured, not guessed."],
  ["Analyse", "Compute signals", "Velocity over 1h, 24h and 7d windows, blended into momentum."],
  ["Classify", "Label movement", "Breakout, climbing, steady or cooling — with honest ≈ estimates."],
  ["Publish", "Update the radar", "Refresh the scope, the screener and every repo dossier."],
] as const;

const FAQ = [
  ["Is velocity always measured?", "No. A ≈ prefix marks an estimate from the repo's lifetime star rate. It is replaced by a measured value once FirstBlip holds a snapshot old enough for that window."],
  ["Does a high builder ratio prove production use?", "No. Forks relative to stars is an audience-shape clue only. Forks show copying activity, not verified usage."],
  ["Are license tiers legal advice?", "No. They are a first-pass grouping of the license each repository declares. Always read the actual license text and the terms of its dependencies."],
  ["Is every GitHub repository tracked?", "No. FirstBlip keeps a discovery catalogue across 20 sectors. Any other public repository can be pulled in on demand from search or Compare."],
] as const;

function Index() {
  const { data } = useSuspenseQuery({ ...overviewQuery, initialData: Route.useLoaderData() });
  const { overview, top, fresh } = data;
  const empty = overview.repos === 0;
  const leader = top[0];
  const measuredPct = overview.repos > 0 ? Math.round((overview.measured / overview.repos) * 100) : 0;
  const sectorMap = new Map(overview.sectors.map((s) => [s.sector, s]));
  const maxSector = Math.max(1, ...overview.sectors.map((s) => s.count));
  const maxLang = Math.max(1, ...overview.languages.map((l) => l.count));
  const tiers = LICENSE_TIERS.map((tier) => ({
    tier,
    count: overview.licenses
      .filter((l) => licenseTier(l.license === "NONE" ? null : l.license) === tier)
      .reduce((sum, l) => sum + l.count, 0),
  }));

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <img
          src={heroImage}
          alt=""
          width={1672}
          height={941}
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-right opacity-80"
        />
        <div className="absolute inset-0 bg-linear-to-r from-background via-background/85 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-linear-to-t from-background to-transparent" />
        <div className="relative mx-auto grid grid-cols-1 max-w-7xl gap-10 px-4 pb-16 pt-16 sm:px-6 md:pb-24 md:pt-24 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-end">
          <div className="min-w-0">
          <p className="label-mono inline-flex items-center gap-2 border border-signal px-2.5 py-1 text-signal">
            <span className="size-1.5 rounded-full bg-signal" />
            Open source · Open signal · Zero noise
          </p>
          <h1 className="mt-8 font-display text-[clamp(3.25rem,13vw,10rem)] font-black uppercase leading-[0.86] tracking-tighter">
            First
            <br />
            <span className="text-signal">Blip</span>
            <span className="text-hot">.</span>
          </h1>
          <p className="mt-8 max-w-2xl font-display text-xl font-medium leading-tight sm:text-3xl">
            The next breakout repo. <span className="text-muted-foreground">Before the rest of the world sees it.</span>
          </p>
          <p className="mt-5 max-w-xl text-base text-muted-foreground">
            FirstBlip sweeps 20 developer sectors, records its own star snapshots and ranks what is actually
            accelerating — so you catch the signal while it is still a blip.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link
              to="/screener"
              className="glow-signal inline-flex items-center gap-2 bg-signal px-6 py-4 font-display text-sm font-bold uppercase text-primary-foreground transition-transform hover:-translate-y-0.5"
            >
              Launch screener <ArrowUpRight className="size-4" />
            </Link>
            <Link
              to="/docs"
              className="inline-flex items-center gap-2 border border-foreground px-6 py-4 font-display text-sm font-bold uppercase transition-colors hover:border-hot hover:text-hot"
            >
              How it's measured <ArrowRight className="size-4" />
            </Link>
          </div>
          <dl className="mt-14 grid max-w-3xl grid-cols-2 border border-border bg-background/70 backdrop-blur-sm sm:grid-cols-4">
            {[
              [empty ? "…" : overview.repos.toLocaleString("en-US"), "Live repos"],
              [empty ? "…" : formatCompact(overview.stars), "Stars monitored"],
              [String(SECTOR_NAMES.length), "Signal sectors"],
              [`${measuredPct}%`, "24h measured"],
            ].map(([value, label]) => (
              <div key={label} className="border-b border-r border-border p-4 last:border-r-0 sm:border-b-0">
                <dd className="font-display text-2xl font-bold tabular-nums sm:text-3xl">{value}</dd>
                <dt className="label-mono mt-1 text-muted-foreground">{label}</dt>
              </div>
            ))}
          </dl>
          </div>
          {leader ? (
            <Link
              to="/repo/$owner/$name"
              params={{ owner: leader.owner, name: leader.name }}
              className="group block border border-hot bg-background/85 p-6 backdrop-blur-md transition-shadow hover:glow-hot"
            >
              <p className="label-mono flex items-center gap-2 text-hot">
                <span className="size-1.5 rounded-full bg-hot" />
                Loudest blip right now
              </p>
              <span className="mt-4 flex min-w-0 items-center gap-3">
                {leader.avatar_url ? (
                  <img src={`${leader.avatar_url}&s=96`} alt="" width={44} height={44} className="size-11 shrink-0 border border-border" />
                ) : null}
                <span className="min-w-0">
                  <span className="label-mono block truncate text-muted-foreground">{leader.owner}</span>
                  <span className="block truncate font-display text-xl font-bold group-hover:text-hot">{leader.name}</span>
                </span>
              </span>
              <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{leader.description ?? "No description provided."}</p>
              <dl className="mt-5 grid grid-cols-3 gap-px border border-border bg-border">
                <div className="bg-background p-3">
                  <dt className="label-mono text-muted-foreground">Momentum</dt>
                  <dd className="mt-1 font-display text-lg font-bold tabular-nums text-hot">{leader.momentum.toFixed(1)}</dd>
                </div>
                <div className="bg-background p-3">
                  <dt className="label-mono text-muted-foreground">24h</dt>
                  <dd className="mt-1 text-lg"><Velocity value={leader.v24h} measured={leader.v24h_measured} /></dd>
                </div>
                <div className="bg-background p-3">
                  <dt className="label-mono text-muted-foreground">Stars</dt>
                  <dd className="mt-1 font-display text-lg font-bold tabular-nums">{formatCompact(leader.stars)}</dd>
                </div>
              </dl>
              <span className="label-mono mt-4 inline-flex items-center gap-2 text-signal">
                Open dossier <ArrowUpRight className="size-3.5" />
              </span>
            </Link>
          ) : null}
        </div>
      </section>

      {/* Scope + top 5 */}
      <section className="bg-grid border-b border-border">
        <div className="mx-auto grid grid-cols-1 max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div>
            <SectionLabel>Radar scope</SectionLabel>
            <h2 className="mt-2 font-display text-3xl font-bold uppercase sm:text-4xl">Live contacts</h2>
            <div className="mt-6">
              <RadarScope repos={top} />
            </div>
          </div>
          <div>
            <SectionLabel>Top 5 breakouts</SectionLabel>
            <h2 className="mt-2 font-display text-3xl font-bold uppercase sm:text-4xl">Loudest signals</h2>
            <div className="mt-6 border border-signal bg-background">
              {top.length === 0 ? (
                <p className="label-mono p-6 text-muted-foreground">
                  First sweep in progress — contacts appear within a minute.
                </p>
              ) : (
                top.slice(0, 5).map((repo, i) => <RepoLine key={repo.id} repo={repo} rank={i + 1} />)
              )}
            </div>
            <Link to="/screener" className="label-mono mt-4 inline-flex items-center gap-2 text-signal hover:text-foreground">
              View full screener <ArrowUpRight className="size-3.5" />
            </Link>

            <div className="mt-10">
              <SectionLabel>Fresh launches · under 30 days old</SectionLabel>
              <div className="mt-4 border border-border bg-background">
                {fresh.length === 0 ? (
                  <p className="label-mono p-6 text-muted-foreground">No launches catalogued yet.</p>
                ) : (
                  fresh.slice(0, 4).map((repo) => <RepoLine key={repo.id} repo={repo} />)
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sectors */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <SectionLabel>20-sector ecosystem</SectionLabel>
            <h2 className="mt-2 font-display text-3xl font-bold uppercase sm:text-5xl">Pick your band</h2>
          </div>
          <p className="label-mono text-muted-foreground">{overview.repos.toLocaleString("en-US")} repos tracked</p>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-4 lg:grid-cols-5">
          {SECTOR_NAMES.map((name) => {
            const s = sectorMap.get(name);
            return (
              <Link
                key={name}
                to="/sector/$name"
                params={{ name }}
                style={hueStyle(name)}
                className="group relative bg-background p-4 transition-colors hover:bg-accent"
              >
                <span className="hue-bg absolute inset-y-0 left-0 w-1" style={{ opacity: 0.25 + ((s?.count ?? 0) / maxSector) * 0.75 }} />
                <span className="hue-text block truncate font-display text-sm font-bold uppercase">{name}</span>
                <span className="mt-3 block font-display text-2xl font-bold tabular-nums">{s?.count ?? 0}</span>
                <span className="label-mono text-muted-foreground">
                  repos · avg {s ? s.momentum.toFixed(1) : "0.0"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Pipeline */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionLabel>Six-step telemetry flow</SectionLabel>
          <h2 className="mt-2 font-display text-3xl font-bold uppercase sm:text-5xl">Intelligence pipeline</h2>
          <ol className="mt-10 grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {PIPELINE.map(([step, title, body], i) => (
              <li key={step} className="bg-background p-6">
                <p className="font-display text-5xl font-black text-outline">{String(i + 1).padStart(2, "0")}</p>
                <p className="label-mono mt-4 text-signal">{step}</p>
                <h3 className="mt-1 font-display text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Language mix + license triage */}
      <section className="mx-auto grid grid-cols-1 max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <SectionLabel>Language mix</SectionLabel>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase sm:text-3xl">What the catalogue is written in</h2>
          <ul className="mt-6 space-y-2">
            {overview.languages.length === 0 ? (
              <li className="label-mono text-muted-foreground">Waiting for catalogue data.</li>
            ) : (
              overview.languages.map((l) => (
                <li key={l.language}>
                  <Link
                    to="/screener"
                    search={{ lang: l.language }}
                    className="group grid grid-cols-[7rem_minmax(0,1fr)_3rem] items-center gap-3"
                  >
                    <span className="truncate font-mono text-sm group-hover:text-signal">{l.language}</span>
                    <span className="h-3 bg-muted">
                      <span className="block h-full bg-signal" style={{ width: `${(l.count / maxLang) * 100}%` }} />
                    </span>
                    <span className="text-right font-mono text-sm tabular-nums text-muted-foreground">{l.count}</span>
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>
        <div>
          <SectionLabel>License risk triage</SectionLabel>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase sm:text-3xl">Declared licenses, grouped</h2>
          <dl className="mt-6 grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3">
            {tiers.map((t) => (
              <div key={t.tier} className="bg-background p-4">
                <dd className="font-display text-2xl font-bold tabular-nums">{t.count}</dd>
                <dt className="label-mono mt-1 text-muted-foreground">{t.tier}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted-foreground">
            A first-pass grouping, not legal advice. A missing declaration is not permission to reuse code, and
            dependencies can carry their own terms.{" "}
            <Link to="/docs" hash="limitations" className="text-signal hover:underline">Read limitations</Link>
          </p>
        </div>
      </section>

      {/* Fight card + search */}
      <section className="border-y border-border bg-surface">
        <div className="mx-auto grid grid-cols-1 max-w-7xl gap-px px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-12">
          <div>
            <SectionLabel>Peer fight card</SectionLabel>
            <h2 className="mt-2 font-display text-2xl font-bold uppercase sm:text-3xl">Head-to-head, one click away</h2>
            <Link
              to="/compare"
              search={{ a: "oven-sh/bun", b: "nodejs/node" }}
              className="group mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 border border-hot bg-background p-6 transition-shadow hover:glow-hot"
            >
              <span className="min-w-0">
                <span className="label-mono text-muted-foreground">Side A</span>
                <span className="block truncate font-display text-lg font-bold">oven-sh/bun</span>
              </span>
              <Swords className="size-8 text-hot" />
              <span className="min-w-0 text-right">
                <span className="label-mono text-muted-foreground">Side B</span>
                <span className="block truncate font-display text-lg font-bold">nodejs/node</span>
              </span>
            </Link>
            <p className="mt-3 text-sm text-muted-foreground">Any two public repositories work — type owner/name on the Compare page.</p>
          </div>
          <div className="mt-12 lg:mt-0">
            <SectionLabel>Command palette</SectionLabel>
            <h2 className="mt-2 font-display text-2xl font-bold uppercase sm:text-3xl">Jump to any repository</h2>
            <button
              type="button"
              onClick={openPalette}
              className="mt-6 flex w-full items-center gap-3 border border-border bg-background p-6 text-left transition-colors hover:border-signal"
            >
              <Search className="size-6 shrink-0 text-signal" />
              <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">Search repos, or type owner/name…</span>
              <kbd className="label-mono shrink-0 border border-border px-2 py-1">/</kbd>
            </button>
            <p className="mt-3 text-sm text-muted-foreground">Press <kbd className="font-mono">/</kbd> or <kbd className="font-mono">⌘K</kbd> anywhere.</p>
          </div>
        </div>
      </section>

      {/* Formulas + FAQ */}
      <section className="mx-auto grid grid-cols-1 max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <SectionLabel>Transparent methodology</SectionLabel>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase sm:text-3xl">Formulas, in the open</h2>
          <div className="mt-6 space-y-px border border-border bg-border">
            {[
              ["Momentum", "3·v_1h + 1.5·v_24h + 0.5·v_7d"],
              ["Velocity", "(stars_now − stars_then) / stars_then × 100"],
              ["Builder ratio", "forks / stars × 100"],
            ].map(([name, formula]) => (
              <div key={name} className="bg-background p-4">
                <p className="label-mono text-signal">{name}</p>
                <code className="mt-1 block break-words font-mono text-sm">{formula}</code>
              </div>
            ))}
          </div>
          <Link to="/docs" className="label-mono mt-4 inline-flex items-center gap-2 text-signal hover:text-foreground">
            Full methodology <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <div>
          <SectionLabel>Developer FAQ</SectionLabel>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase sm:text-3xl">Honest answers</h2>
          <Accordion type="single" collapsible className="mt-4">
            {FAQ.map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-left font-display text-sm font-medium">{q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="border border-signal bg-signal p-8 text-primary-foreground sm:p-14">
          <h2 className="font-display text-4xl font-black uppercase leading-none sm:text-7xl">Discover. Analyse. Ship.</h2>
          <p className="mt-4 max-w-xl text-base font-medium">Measured signals, honest history, zero noise.</p>
          <Link
            to="/screener"
            className="mt-8 inline-flex items-center gap-2 bg-background px-6 py-4 font-display text-sm font-bold uppercase text-foreground transition-transform hover:-translate-y-0.5"
          >
            Explore the radar <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
