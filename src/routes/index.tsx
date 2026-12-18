import { RouteError } from "@/components/route-states";
import { RecentStrip } from "@/components/recent-strip";
import { ChapterHead, ChapterRail, CountUp, GraphSketch } from "@/components/landing-fx";
import { useLandingFx } from "@/hooks/use-landing-fx";
import { chapter, stagger } from "@/lib/landing-fx";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  MessagesSquare,
  Search,
  ShieldCheck,
  Swords,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import heroImage from "@/assets/hero-monolith.jpg";
import { openPalette } from "@/components/command-palette";
import { firstCallDay } from "@/lib/early";
import { DocsLink, Bars, StateBox, Tile, TileGrid } from "@/components/kit";
import { RadarScope } from "@/components/radar-scope";
import {
  hueStyle,
  RepoCard,
  RepoLine,
  SectionLabel,
  SignalBadge,
  Spark,
  Velocity,
} from "@/components/repo-bits";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { overviewQuery, signalCountsQuery } from "@/lib/radar.queries";
import { CALL_THRESHOLD, PARTS, WARMUP_DAYS, type PartKey } from "@/lib/early";
import { SECTOR_NAMES } from "@/lib/sectors";
import { classifySignal, formatCompact, LICENSE_TIERS, licenseTier } from "@/lib/signals";

const SECTOR_COUNT = SECTOR_NAMES.length;

const EARLY_COPY: Record<PartKey, string> = {
  accel: "Today's star gain against a usual day, and growth over the week.",
  forks: "Builders copying the code, relative to the forks it already had.",
  contributors: "Authors whose first commit landed in the last two weeks.",
  heartbeat: "Commits this week: the code has to be moving too.",
  notable: "Recent stargazers with 1,000 or more followers.",
  hn: "Points on Hacker News stories that link to the repo.",
};

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(overviewQuery),
  head: () => ({
    meta: [
      { title: "FirstBlip — see open-source breakouts before they trend" },
      {
        name: "description",
        content: `A live radar for open source. FirstBlip sweeps ${SECTOR_COUNT} developer sectors on GitHub, measures star velocity and ranks the repos gaining momentum right now.`,
      },
      { property: "og:title", content: "FirstBlip — see open-source breakouts before they trend" },
      {
        property: "og:description",
        content: `A live radar for open source: ${SECTOR_COUNT} sectors, measured momentum, zero noise.`,
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>Telemetry is unavailable. Try again shortly.</RouteError>
  ),
  notFoundComponent: () => null,
});

const WRAP = "mx-auto max-w-[100rem] px-4 sm:px-6";
const H2 = "mt-2 font-display text-4xl font-black uppercase leading-[0.95] sm:text-6xl";
const H2_SPLIT = "mt-2 font-display text-3xl font-black uppercase leading-[0.95] sm:text-4xl";
const PAD = "py-24 sm:py-28";
const LEAD = "mt-4 max-w-2xl text-muted-foreground";

const PIPELINE = [
  [
    "Discover",
    "Find candidates",
    `Sweep ${SECTOR_COUNT} sectors for fresh launches and established giants.`,
  ],
  ["Ingest", "Fetch live data", "Pull stars, forks, topics and licenses straight from GitHub."],
  ["Snapshot", "Record metrics", "Store timestamped counts so growth is measured, not guessed."],
  ["Analyse", "Compute signals", "Velocity over 1h, 24h and 7d windows, blended into momentum."],
  [
    "Classify",
    "Label movement",
    "Breakout, climbing, steady or cooling — with honest ≈ estimates.",
  ],
  ["Publish", "Update the radar", "Refresh the scope, the screener and every repo dossier."],
] as const;

const SIGNALS = [
  [
    "BREAKOUT",
    "Measured momentum 25 or more",
    "Recorded stars are arriving far faster than normal. Never given from an estimate.",
  ],
  ["CLIMBING", "Momentum 5 or more", "Clearly accelerating. Worth a look before it gets loud."],
  ["STEADY", "Momentum under 5", "Healthy and predictable. Most of open source lives here."],
  [
    "COOLING",
    "Measured 24h drop",
    "Stars went down over a measured day. Never shown from an estimate.",
  ],
] as const;

const DOSSIER = [
  "Momentum and 1h / 24h / 7d velocity, measured or marked ≈",
  "Interactive star history on a true time axis: 24H, 7D, 30D, 90D, 1Y and All, with every snapshot readable",
  "Star integrity: do commits and forks back the stars up?",
  "Anomaly radar for patterns worth a second look",
  "Maintainer concentration, license tier and hygiene checks",
  "Quick-launch commands, a sector rival fight card and a discussion",
] as const;

const SCAN_CHECKS = [
  ["Vulnerable algorithms", "RSA, ECDSA / ECDH and Curve25519 in code and dependencies."],
  ["Readiness score", "Does the repo already speak ML-KEM or ML-DSA?"],
  ["Migration guide", "A suggested replacement for every finding."],
  ["Other risks", "Advisories, vulnerable dependencies, missing policy, stale code."],
] as const;

const FAQ = [
  [
    "Is velocity always measured?",
    "No. A ≈ prefix marks an estimate from the repo's lifetime star rate. It is replaced by a measured value once FirstBlip holds a snapshot old enough for that window.",
  ],
  [
    'Why do some numbers say "warming up"?',
    "FirstBlip only trusts growth it has recorded itself. A window shows as warming up until enough snapshots exist to measure it.",
  ],
  [
    "Does a high builder ratio prove production use?",
    "No. Forks relative to stars is an audience-shape clue only. Forks show copying activity, not verified usage.",
  ],
  [
    "Are license tiers legal advice?",
    "No. They are a first-pass grouping of the license each repository declares. Always read the actual license text and the terms of its dependencies.",
  ],
  [
    "Is every GitHub repository tracked?",
    `No. FirstBlip keeps a discovery catalogue across ${SECTOR_COUNT} sectors. Any other public repository can be pulled in on demand from search or Compare.`,
  ],
  [
    "Is the post-quantum scanner an audit?",
    "No. It matches algorithm and library names in GitHub's code index and dependency list. Treat it as triage that tells you where to look first.",
  ],
] as const;

const REPO_RE = /^([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})$/;

/** The one search box: owner/name opens that dossier, anything else searches the screener. */
function HeroSearch() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  return (
    <form
      role="search"
      className="mt-8 grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] border border-signal bg-background/90 backdrop-blur-sm focus-within:glow-signal"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value
          .trim()
          .replace(/^https?:\/\/github\.com\//i, "")
          .replace(/\/+$/, "");
        const direct = REPO_RE.exec(q);
        if (direct && direct[1] && direct[2]) {
          void navigate({
            to: "/repo/$owner/$name",
            params: { owner: direct[1], name: direct[2] },
          });
        } else {
          void navigate({ to: "/screener", search: q ? { q } : {} });
        }
      }}
    >
      <label className="flex min-w-0 items-center gap-3 px-4">
        <Search className="size-5 shrink-0 text-signal" aria-hidden="true" />
        <span className="sr-only">Search repositories</span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Repo, topic or owner"
          autoComplete="off"
          spellCheck={false}
          className="h-14 min-w-0 flex-1 bg-transparent font-mono text-sm outline-hidden placeholder:text-muted-foreground sm:text-base"
        />
      </label>
      <button
        type="submit"
        className="bg-signal px-5 font-display text-sm font-bold uppercase text-primary-foreground sm:px-8"
      >
        Scan
      </button>
    </form>
  );
}

/** Section heading that uses the full width on desktop: title left, lead right. */
function Head({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-12 lg:grid-cols-2 lg:items-end">
      <div className="min-w-0">
        <SectionLabel>{label}</SectionLabel>
        <h2 className={H2}>{title}</h2>
      </div>
      <p className="mt-4 text-muted-foreground lg:mt-0">{children}</p>
    </div>
  );
}

const OFFERS = [
  {
    title: "Find what is rising",
    text: "A ranked radar and a filterable screener show which projects are gaining stars fastest right now, by sector, language or license.",
    to: "/screener",
    cta: "Open the screener",
  },
  {
    title: "Check before you trust",
    text: "Every project has a dossier: star history, whether commits and forks back the stars up, who maintains it and its license. Compare up to four side by side.",
    to: "/compare",
    cta: "Compare repos",
  },
  {
    title: "See calls with receipts",
    text: "An Early Signal score from 0 to 100 flags likely breakouts. Each call is logged with a date and checked 7 and 30 days later, hits and misses alike.",
    to: "/calls",
    cta: "See the track record",
  },
  {
    title: "Test the cryptography",
    text: "A free scanner checks any public project for encryption that quantum computers will break, and suggests what to replace it with.",
    to: "/scanner",
    cta: "Open the scanner",
  },
] as const;

function Index() {
  const { data } = useSuspenseQuery({ ...overviewQuery, initialData: Route.useLoaderData() });
  const { overview, top, fresh, record } = data;
  const firstCall = firstCallDay(data.since);
  const pct = (hits: number, checked: number) => `${Math.round((hits / checked) * 100)}%`;
  const empty = overview.repos === 0;
  const leader = top[0];
  const leaderHot = leader ? classifySignal(leader) === "BREAKOUT" : false;
  const measuredShare = overview.repos > 0 ? overview.measured / overview.repos : 0;
  const sectorMap = new Map(overview.sectors.map((s) => [s.sector, s]));
  const maxSector = Math.max(1, ...overview.sectors.map((s) => s.count));
  // Counted in the database across every tracked repo, refreshed every minute.
  const { data: counts } = useQuery({ ...signalCountsQuery, initialData: data.signals });
  const signalCount = (label: string) => {
    const n = counts
      ? counts[label.toLowerCase() as "breakout" | "climbing" | "steady" | "cooling"]
      : undefined;
    return n === undefined ? "—" : n.toLocaleString("en-US");
  };
  const tiers = LICENSE_TIERS.map((tier) => ({
    tier,
    count: overview.licenses
      .filter((l) => licenseTier(l.license === "NONE" ? null : l.license) === tier)
      .reduce((sum, l) => sum + l.count, 0),
  }));
  const [allSectors, setAllSectors] = useState(false);
  const rankedSectors = [...SECTOR_NAMES].sort(
    (a, b) => (sectorMap.get(b)?.count ?? 0) - (sectorMap.get(a)?.count ?? 0),
  );
  const shownSectors = allSectors ? rankedSectors : rankedSectors.slice(0, 8);
  useLandingFx();

  return (
    <>
      <ChapterRail />
      {/* Hero: the promise, one search box, the numbers, then the featured blip over a quiet radar */}
      <section className="relative overflow-hidden border-b border-border">
        <img
          src={heroImage}
          alt=""
          width={1672}
          height={941}
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-right opacity-15 grayscale"
        />
        <div className="absolute inset-0 bg-linear-to-r from-background via-background/95 to-background/80" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-background to-transparent" />
        <div
          className={`relative ${WRAP} grid grid-cols-1 gap-x-12 gap-y-12 pb-14 pt-12 md:pb-16 md:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]`}
        >
          <div className="min-w-0">
            <p className="label-mono text-signal">Open-source radar · free · no account needed</p>
            <h1 className="mt-4 max-w-4xl font-display text-[clamp(2.25rem,6vw,4.5rem)] font-black uppercase leading-[0.95] tracking-tight lg:text-[clamp(2.5rem,4.4vw,3.75rem)]">
              See the next breakout repo <span className="text-signal">before everyone else.</span>
            </h1>
            <p className="mt-5 text-base text-foreground/85 sm:text-lg">
              Rising GitHub projects, measured every hour.
            </p>
            <HeroSearch />
            <p className="label-mono mt-3 hidden flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground sm:flex">
              <span>Or jump in:</span>
              <Link to="/screener" className="text-foreground/85 hover:text-signal">
                Full screener
              </Link>
              <Link
                to="/sector/$name"
                params={{ name: "AI & Agents" }}
                className="text-foreground/85 hover:text-signal"
              >
                AI & Agents
              </Link>
              <Link
                to="/sector/$name"
                params={{ name: "Rust" }}
                className="text-foreground/85 hover:text-signal"
              >
                Rust
              </Link>
              <Link to="/calls" className="text-foreground/85 hover:text-signal">
                Track record
              </Link>
              <Link to="/scanner" className="text-foreground/85 hover:text-signal">
                Post-quantum scanner
              </Link>
            </p>
            <TileGrid className="mt-8 grid-cols-2 bg-background/80 backdrop-blur-sm md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 [&>*]:bg-transparent">
              <Tile
                label="Repos on the radar"
                value={overview.repos.toLocaleString("en-US")}
                pending={empty}
              />
              <Tile label="Stars monitored" value={formatCompact(overview.stars)} pending={empty} />
              <Tile label="Signal sectors" value={SECTOR_COUNT} />
              <Tile
                label="24h velocity measured"
                info="measured"
                value={`${Math.round(measuredShare * 100)}%`}
                pending={measuredShare < 0.5}
                hint={measuredShare < 0.5 ? "Needs a full day of snapshots" : "Of tracked repos"}
              />
            </TileGrid>
            <Link
              to="/calls"
              aria-label="Called it track record"
              className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 border border-border bg-background/80 px-4 py-3 hover:border-signal"
            >
              <span className="label-mono text-signal">Called it hit rate</span>
              {record.calls === 0 ? (
                <span className="text-sm text-foreground/85">
                  {firstCall
                    ? `First call possible ${firstCall}`
                    : "First call possible after 7 days of readings"}
                </span>
              ) : (
                <>
                  <span className="text-sm">
                    <span className="num text-base text-foreground">
                      {record.checked7 > 0 ? pct(record.hits7, record.checked7) : "Warming up"}
                    </span>{" "}
                    <span className="text-muted-foreground">7-day · {record.checked7} checked</span>
                  </span>
                  <span className="text-sm">
                    <span className="num text-base text-foreground">
                      {record.checked30 > 0 ? pct(record.hits30, record.checked30) : "Warming up"}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      30-day · {record.checked30} checked
                    </span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {record.calls} {record.calls === 1 ? "call" : "calls"} logged
                  </span>
                </>
              )}
              <span className="label-mono ml-auto text-muted-foreground">Track record →</span>
            </Link>
            <DocsLink to="called-it" className="mt-1">
              How calls and hit rates work
            </DocsLink>
            {leader ? (
              <Link
                to="/repo/$owner/$name"
                params={{ owner: leader.owner, name: leader.name }}
                className={`group mt-6 grid min-w-0 grid-cols-1 gap-x-8 border bg-background/90 p-5 backdrop-blur-md transition-shadow sm:p-6 md:max-lg:grid-cols-[minmax(0,1fr)_auto] md:max-lg:items-center xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center ${leaderHot ? "border-hot glow-hot" : "border-signal hover:glow-signal"}`}
              >
                <span className="min-w-0">
                  <span className={`label-mono block ${leaderHot ? "text-hot" : "text-signal"}`}>
                    Loudest blip right now
                  </span>
                  <span className="mt-3 flex min-w-0 items-center gap-3">
                    {leader.avatar_url ? (
                      <img
                        src={`${leader.avatar_url}&s=96`}
                        alt=""
                        width={44}
                        height={44}
                        className="size-11 shrink-0 border border-border"
                      />
                    ) : null}
                    <span className="min-w-0">
                      <span className="label-mono block truncate text-muted-foreground">
                        {leader.owner}
                      </span>
                      <span className="block truncate font-display text-xl font-bold group-hover:text-signal sm:text-2xl">
                        {leader.name}
                      </span>
                    </span>
                  </span>
                  <span className="mt-3 line-clamp-2 block text-sm text-muted-foreground">
                    {leader.description ?? "No description provided."}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="mt-5 grid grid-cols-[repeat(3,auto)] items-end justify-between gap-x-6 border-t border-border pt-4 md:max-lg:mt-0 md:max-lg:border-t-0 md:max-lg:pt-0 xl:mt-0 xl:border-t-0 xl:pt-0">
                    <span className="min-w-0">
                      <span className="label-mono block text-muted-foreground">Momentum</span>
                      <span className="flex items-center gap-2">
                        <span
                          className={`num text-2xl sm:text-3xl ${leaderHot ? "text-hot" : "text-signal"}`}
                        >
                          {leader.momentum.toFixed(1)}
                        </span>
                        <Spark
                          points={leader.spark}
                          hot={leaderHot}
                          className="h-4 w-12 opacity-60"
                        />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="label-mono block text-muted-foreground">24h</span>
                      <span className="block text-xl sm:text-2xl">
                        <Velocity value={leader.v24h} measured={leader.v24h_measured} />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="label-mono block text-muted-foreground">Stars</span>
                      <span className="num block text-2xl sm:text-3xl">
                        {formatCompact(leader.stars)}
                      </span>
                    </span>
                  </span>
                  <span className="label-mono mt-4 flex items-center gap-2 text-signal md:max-lg:justify-end xl:justify-end">
                    Open dossier <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            ) : (
              <StateBox kind="warming" className="mt-6">
                First sweep in progress — the loudest blip appears here within a minute.
              </StateBox>
            )}
          </div>

          <div className="min-w-0 lg:self-center">
            <div className="min-w-0">
              <h2 className="sr-only">Radar</h2>
              {top.length === 0 ? (
                <StateBox kind="warming">
                  First sweep in progress — contacts appear within a minute.
                </StateBox>
              ) : (
                <RadarScope repos={top} />
              )}
            </div>
          </div>
        </div>
      </section>

      <RecentStrip className={`${WRAP} pt-8`} />

      {/* What FirstBlip is, in plain words */}
      <section {...chapter("what")} className={`scroll-mt-20 ${WRAP} ${PAD}`}>
        <ChapterHead id="what" />
        <Head label="What is FirstBlip" title="A radar for open-source code">
          FirstBlip is a free website that watches{" "}
          {overview.repos > 0 ? overview.repos.toLocaleString("en-US") : "thousands of"} public code
          projects (repositories) on GitHub across {SECTOR_COUNT} sectors. Every hour it records
          their stars, forks and commits, so it can show which projects are really speeding up,
          before they reach the trending lists. It is made for developers, investors and writers who
          want to know what is rising while it is still small.
        </Head>
        <ol className="mt-10 grid grid-cols-1 border-l border-t border-border sm:grid-cols-2 lg:grid-cols-4">
          {OFFERS.map((o, i) => (
            <li
              key={o.title}
              className="fx-spot flex flex-col border-b border-r border-border bg-background p-5 sm:p-6"
            >
              <p className="num text-sm text-signal">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-3 font-display text-lg font-bold">{o.title}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{o.text}</p>
              <Link
                to={o.to}
                className="label-mono mt-5 inline-flex min-h-11 items-center gap-2 text-signal hover:text-foreground"
              >
                {o.cta} <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted-foreground">
          Also here:{" "}
          <Link to="/authors" className="text-signal underline underline-offset-4">
            builder profiles
          </Link>
          , the{" "}
          <Link to="/graph" className="text-signal underline underline-offset-4">
            builder graph
          </Link>
          ,{" "}
          <Link to="/community" className="text-signal underline underline-offset-4">
            community rooms
          </Link>
          , a{" "}
          <Link to="/watchlist" className="text-signal underline underline-offset-4">
            watchlist
          </Link>{" "}
          and the{" "}
          <Link to="/qday" className="text-signal underline underline-offset-4">
            Q-Day clock
          </Link>
          . Signals are not advice and scans are not security audits.{" "}
          <Link to="/disclaimer" className="text-signal underline underline-offset-4">
            Read the disclaimer
          </Link>
          .
        </p>
      </section>

      {/* Early Signal + top 5 */}
      <section
        {...chapter("early", "early")}
        className="relative scroll-mt-20 overflow-hidden border-y border-border bg-surface"
      >
        <div className="fx-bg fx-rings" aria-hidden="true" />
        <div
          className={`relative ${WRAP} grid grid-cols-1 gap-10 ${PAD} lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`}
        >
          <ChapterHead id="early" />
          <div className="min-w-0">
            <SectionLabel>Early Signal</SectionLabel>
            <h2 className={H2}>Flagged before it trended</h2>
            <p className={LEAD}>
              Every tracked repo gets an Early Signal from 0 to 100, with a direction and a
              confidence. When one crosses {CALL_THRESHOLD}, FirstBlip logs a dated call in public —
              then shows what happened 7 and 30 days later, hits and misses alike.
            </p>
            <ol className="mt-8 grid grid-cols-1 border-l border-t border-border sm:grid-cols-2">
              {PARTS.map((p, i) => (
                <li
                  key={p.key}
                  className="fx-spot border-b border-r border-border bg-background p-4"
                >
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-sm font-bold uppercase">{p.label}</span>
                    <span className="num text-lg text-signal">
                      <CountUp value={p.weight} />
                    </span>
                  </p>
                  <span className="mt-3 block h-1 bg-muted" aria-hidden="true">
                    <span
                      className="fx-bar block h-full bg-signal"
                      style={{ ...stagger(i), width: `${p.weight}%` }}
                    />
                  </span>
                  <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
                    {EARLY_COPY[p.key]}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-muted-foreground">
              A signal, not advice. A score stays “warming up” until a repo has {WARMUP_DAYS} days
              of readings.
            </p>
            <Link to="/calls" className="btn-solid mt-5 gap-2">
              See the track record <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="min-w-0">
            <SectionLabel>Top 5 right now</SectionLabel>
            <h2 className={H2}>Loudest signals</h2>
            <div className="mt-6 border border-signal">
              {top.length === 0 ? (
                <StateBox kind="warming" className="border-0">
                  First sweep in progress — contacts appear within a minute.
                </StateBox>
              ) : (
                top
                  .slice(0, 5)
                  .map((repo, i) => <RepoLine key={repo.id} repo={repo} rank={i + 1} />)
              )}
            </div>
            <Link
              to="/screener"
              className="label-mono mt-4 inline-flex items-center gap-2 text-signal hover:text-foreground"
            >
              View full screener <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Signal labels */}
      <section {...chapter("labels")} className={`scroll-mt-20 ${WRAP} ${PAD}`}>
        <ChapterHead id="labels" />
        <Head label="Four labels, plain rules" title="What the radar is saying">
          Every repository carries one label.{" "}
          {counts ? (
            <>
              The counts cover all {counts.total.toLocaleString("en-US")} tracked repos and update
              as new readings come in.
            </>
          ) : (
            "The counts cover every tracked repo and update as new readings come in."
          )}{" "}
          <DocsLink to="labels">How labels work / why Breakout can be 0</DocsLink>
        </Head>
        <ol className="mt-10 grid grid-cols-2 border-l border-t border-border lg:grid-cols-4">
          {SIGNALS.map(([label, rule, text]) => (
            <li
              key={label}
              className={`fx-spot border-b border-r border-border bg-background p-4 sm:p-6 ${label === "BREAKOUT" ? "hot-row" : ""}`}
            >
              <p
                className={`num text-4xl sm:text-5xl ${label === "BREAKOUT" ? "text-hot" : label === "CLIMBING" ? "text-signal" : "text-foreground"}`}
              >
                {signalCount(label)}
              </p>
              <h3 className="mt-4 font-display text-base font-bold sm:text-lg">{label}</h3>
              <p className="label-mono mt-1 text-muted-foreground">{rule}</p>
              <p className="mt-3 hidden text-sm text-muted-foreground sm:block">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Anatomy of a row */}
      {leader ? (
        <section
          {...chapter("read", "ping")}
          className="scroll-mt-20 border-y border-border bg-surface"
        >
          <div className={`${WRAP} grid grid-cols-1 gap-10 ${PAD} lg:grid-cols-2 lg:items-center`}>
            <ChapterHead id="read" />
            <div className="min-w-0">
              <SectionLabel>How to read a blip</SectionLabel>
              <h2 className={H2}>One row, five facts</h2>
              <ol className="mt-8 space-y-5">
                {[
                  ["Who and what", "Owner and repository, with its sector's colour."],
                  [
                    "Trend line",
                    "The last recorded star counts. Dashed means the history is still warming up.",
                  ],
                  ["Momentum", "One number blending the 1h, 24h and 7d velocities."],
                  ["Signal label", "Breakout, climbing, steady or cooling."],
                  ["≈ honesty mark", "Anything estimated rather than measured wears a ≈."],
                ].map(([title, text], i) => (
                  <li key={title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3">
                    <span
                      className="fx-dot num flex size-9 items-center justify-center border border-signal text-sm text-signal"
                      style={stagger(i)}
                    >
                      {i + 1}
                    </span>
                    <span>
                      <span className="block font-display font-bold">{title}</span>
                      <span className="block text-sm text-muted-foreground">{text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="min-w-0">
              <div className="border border-signal glow-signal">
                <RepoLine repo={leader} rank={1} />
              </div>
              <dl className="mt-px grid grid-cols-3 border-x border-b border-border bg-background">
                {(
                  [
                    ["1h", leader.v1h, leader.v1h_measured],
                    ["24h", leader.v24h, leader.v24h_measured],
                    ["7d", leader.v7d, leader.v7d_measured],
                  ] as const
                ).map(([label, v, m]) => (
                  <div key={label} className="border-r border-border p-4 last:border-r-0">
                    <dt className="label-mono text-muted-foreground">{label} velocity</dt>
                    <dd className="mt-1 text-lg">
                      <Velocity value={v} measured={m} />
                    </dd>
                    <dd className="label-mono mt-1 text-muted-foreground">
                      {m ? "Measured" : "≈ Estimate"}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <SignalBadge repo={leader} />
                <span>This is the live #1 row, not a mock-up.</span>
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Fresh launches */}
      <section
        {...chapter("fresh", "feed")}
        className={`scroll-mt-20 overflow-x-clip ${WRAP} ${PAD}`}
      >
        <ChapterHead id="fresh" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <SectionLabel>Fresh launches · under 30 days old</SectionLabel>
            <h2 className={H2}>New on the scope</h2>
          </div>
          <Link
            to="/screener"
            search={{ sort: "repo_created_at" }}
            className="label-mono inline-flex items-center gap-2 text-signal hover:text-foreground"
          >
            Newest first <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        {fresh.length === 0 ? (
          <StateBox className="mt-8">No launches catalogued yet.</StateBox>
        ) : (
          <div className="fx-feed mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fresh.slice(0, 6).map((repo, i) => (
              <div
                key={repo.id}
                style={stagger(i)}
                className={`fx-spot min-w-0 ${i >= 3 ? "max-sm:hidden" : ""}`}
              >
                <RepoCard repo={repo} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sectors */}
      <section {...chapter("sectors")} className="scroll-mt-20 border-y border-border bg-surface">
        <div className={`${WRAP} ${PAD}`}>
          <ChapterHead id="sectors" />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <SectionLabel>{SECTOR_COUNT}-sector ecosystem</SectionLabel>
              <h2 className={H2}>Pick your band</h2>
            </div>
            <p className="label-mono text-muted-foreground">
              {overview.repos.toLocaleString("en-US")} repos tracked
            </p>
          </div>
          <p className={LEAD}>
            The busiest sectors right now. Each has its own page: the loudest repos, languages,
            licenses, topics and a room to talk.
          </p>
          <div
            id="sector-grid"
            className="mt-8 grid grid-cols-2 border-l border-t border-border md:grid-cols-4"
          >
            {shownSectors.map((name, i) => {
              const s = sectorMap.get(name);
              return (
                <Link
                  key={name}
                  to="/sector/$name"
                  params={{ name }}
                  style={hueStyle(name)}
                  className={`fx-spot group relative border-b border-r border-border bg-background p-4 transition-colors hover:bg-accent sm:p-5 ${!allSectors && i >= 6 ? "max-md:hidden" : ""}`}
                >
                  <span
                    className="hue-bg absolute inset-y-0 left-0 w-1"
                    style={{ opacity: 0.25 + ((s?.count ?? 0) / maxSector) * 0.75 }}
                  />
                  <span className="hue-text block truncate font-display text-sm font-bold uppercase">
                    {name}
                  </span>
                  <span className="num mt-3 block text-2xl">{s?.count ?? 0}</span>
                  <span className="label-mono text-muted-foreground">
                    repos{s && s.momentum >= 0.05 ? ` · avg ${s.momentum.toFixed(1)}` : ""}
                  </span>
                </Link>
              );
            })}
          </div>
          <button
            type="button"
            aria-expanded={allSectors}
            aria-controls="sector-grid"
            onClick={() => setAllSectors((v) => !v)}
            className="btn-line mt-6 gap-2"
          >
            {allSectors ? "Show fewer sectors" : `Show all ${SECTOR_COUNT} sectors`}
          </button>
        </div>
      </section>

      {/* Dossier */}
      <section
        {...chapter("dossier", "unfold")}
        className={`scroll-mt-20 ${WRAP} grid grid-cols-1 gap-10 ${PAD} lg:grid-cols-2 lg:items-center`}
      >
        <ChapterHead id="dossier" />
        <div className="min-w-0">
          <SectionLabel>Every repo gets a dossier</SectionLabel>
          <h2 className={H2}>Past the star count</h2>
          <p className={LEAD}>
            Stars are easy to count and easy to misread. A dossier puts them next to the things that
            should move with them.
          </p>
          <ul className="mt-8 space-y-3">
            {DOSSIER.map((line) => (
              <li key={line} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm">
                <Check className="mt-0.5 size-4 text-signal" aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          {leader ? (
            <Link
              to="/repo/$owner/$name"
              params={{ owner: leader.owner, name: leader.name }}
              className="mt-8 inline-flex items-center gap-2 border border-signal px-5 py-3 font-display text-sm font-bold uppercase text-signal hover:bg-signal hover:text-primary-foreground"
            >
              Open a live dossier <ArrowRight className="size-4" />
            </Link>
          ) : null}
        </div>
        <div
          className="fx-unfold min-w-0 border border-border bg-surface p-5 sm:p-8"
          aria-hidden="true"
        >
          <p className="label-mono text-muted-foreground">Do the stars hold up?</p>
          <p className="num mt-2 text-6xl">
            3<span className="text-2xl text-muted-foreground"> / 3</span>
          </p>
          <ul className="mt-6 divide-y divide-border border border-border">
            {["24h star delta", "Commits in 7 days", "Forks ÷ stars ≥ 2%"].map((c) => (
              <li
                key={c}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 bg-background p-3"
              >
                <Check className="size-4 text-signal" />
                <span className="label-mono text-muted-foreground">{c}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1">
            {Array.from({ length: 28 }, (_, i) => (
              <span
                key={i}
                className={`aspect-square border ${[2, 3, 4, 9, 10, 11, 12, 13, 17, 18, 22, 23, 24, 25, 26, 27].includes(i) ? "border-signal bg-signal" : "border-border"}`}
              />
            ))}
          </div>
          <p className="label-mono mt-3 text-muted-foreground">Trending streak · illustration</p>
        </div>
      </section>

      {/* Scanner */}
      <section
        {...chapter("qday", "scan")}
        className="relative scroll-mt-20 overflow-hidden border-y border-border bg-surface"
      >
        <div className="fx-bg fx-lattice" aria-hidden="true" />
        <span className="fx-scanline" aria-hidden="true" />
        <div className={`fx-scan-body relative ${WRAP} ${PAD}`}>
          <ChapterHead id="qday" />
          <SectionLabel>Post-quantum scanner · free</SectionLabel>
          <h2 className="mt-2 max-w-4xl font-display text-4xl font-black uppercase leading-none sm:text-7xl">
            Will your stack survive <span className="text-hot">Q-day?</span>
          </h2>
          <p className={LEAD}>
            Quantum computers will break RSA and elliptic-curve cryptography. Point the scanner at
            any public repository and see where it is exposed and what to swap in.
          </p>
          <ol className="mt-10 grid grid-cols-1 border-l border-t border-border sm:grid-cols-2 lg:grid-cols-4">
            {SCAN_CHECKS.map(([title, text], i) => (
              <li key={title} className="fx-spot border-b border-r border-border bg-background p-6">
                <p className="font-display text-4xl font-black text-outline">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-4 font-display text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
          <Link
            to="/scanner"
            className="mt-8 inline-flex items-center gap-2 bg-signal px-6 py-4 font-display text-sm font-bold uppercase text-primary-foreground transition-transform hover:-translate-y-0.5"
          >
            <ShieldCheck className="size-4" /> Open the scanner
          </Link>
        </div>
      </section>

      {/* Authors + community */}
      <section {...chapter("builders", "graph")} className="relative scroll-mt-20 overflow-hidden">
        <div className="fx-bg fx-nodes" aria-hidden="true" />
        <div className={`relative ${WRAP} grid grid-cols-1 gap-6 ${PAD} md:grid-cols-2`}>
          <ChapterHead id="builders" />
          <Link
            to="/authors"
            className="fx-spot group relative overflow-hidden border border-border bg-background p-6 transition-colors hover:border-signal sm:p-10"
          >
            <GraphSketch className="absolute right-4 top-4 w-40 sm:right-8 sm:top-8 sm:w-56" />
            <Users className="relative size-8 text-signal" aria-hidden="true" />
            <h2 className="relative mt-6 font-display text-3xl font-black uppercase sm:text-4xl">
              Builders
            </h2>
            <p className="mt-3 text-muted-foreground">
              The people and organisations whose repositories carry the most combined momentum.
              Follow the builders, not just the builds.
            </p>
            <span className="label-mono mt-6 inline-flex items-center gap-2 text-signal">
              See the board <ArrowUpRight className="size-3.5" />
            </span>
          </Link>
          <Link
            to="/community"
            className="fx-spot group border border-border bg-background p-6 transition-colors hover:border-signal sm:p-10"
          >
            <MessagesSquare className="size-8 text-signal" aria-hidden="true" />
            <h2 className="mt-6 font-display text-3xl font-black uppercase sm:text-4xl">
              Open channel
            </h2>
            <p className="mt-3 text-muted-foreground">
              A discussion on every repository and a room for every sector. Compare notes on what is
              breaking out and why.
            </p>
            <span className="label-mono mt-6 inline-flex items-center gap-2 text-signal">
              Join the conversation <ArrowUpRight className="size-3.5" />
            </span>
          </Link>
        </div>
      </section>

      {/* Pipeline */}
      <section
        {...chapter("flow", "steps")}
        className="scroll-mt-20 border-y border-border bg-surface"
      >
        <div className={`${WRAP} ${PAD}`}>
          <ChapterHead id="flow" />
          <SectionLabel>Six-step telemetry flow</SectionLabel>
          <h2 className={H2}>How a blip gets here</h2>
          <ol className="fx-steps mt-10 grid grid-cols-2 border-l border-t border-border lg:grid-cols-3">
            {PIPELINE.map(([step, title, body], i) => (
              <li
                key={step}
                style={stagger(i)}
                className="fx-spot border-b border-r border-border bg-background p-4 sm:p-6"
              >
                <p className="font-display text-3xl font-black text-outline sm:text-5xl">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <p className="label-mono mt-4 text-signal">{step}</p>
                <h3 className="mt-1 font-display text-base font-bold sm:text-lg">{title}</h3>
                <p className="mt-2 hidden text-sm text-muted-foreground sm:block">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Language mix + license triage */}
      <section
        {...chapter("mix")}
        className={`scroll-mt-20 ${WRAP} grid grid-cols-1 gap-12 ${PAD} md:grid-cols-2`}
      >
        <ChapterHead id="mix" />
        <div className="min-w-0">
          <SectionLabel>Language mix</SectionLabel>
          <h2 className={H2_SPLIT}>What the catalogue is written in</h2>
          <div className="mt-6">
            <Bars rows={overview.languages.map((l) => ({ label: l.language, count: l.count }))} />
          </div>
          <Link
            to="/screener"
            className="label-mono mt-4 inline-flex items-center gap-2 text-signal hover:text-foreground"
          >
            Filter by language <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <div className="min-w-0">
          <SectionLabel>License triage</SectionLabel>
          <h2 className={H2_SPLIT}>Declared licenses, grouped</h2>
          <TileGrid className="mt-6 grid-cols-2 lg:grid-cols-3">
            {tiers.map((t) => (
              <Tile key={t.tier} label={t.tier} value={t.count.toLocaleString("en-US")} />
            ))}
          </TileGrid>
          <p className="mt-4 text-sm text-muted-foreground">
            A first-pass grouping, not legal advice. A missing declaration is not permission to
            reuse code, and dependencies can carry their own terms.{" "}
            <Link
              to="/docs"
              hash="limitations"
              className="text-signal underline underline-offset-4"
            >
              Read limitations
            </Link>
          </p>
        </div>
      </section>

      {/* Fight card + search */}
      <section
        {...chapter("fight", "fight")}
        className="scroll-mt-20 overflow-x-clip border-y border-border bg-surface"
      >
        <div className={`${WRAP} grid grid-cols-1 gap-12 ${PAD} md:grid-cols-2`}>
          <ChapterHead id="fight" />
          <div className="min-w-0">
            <SectionLabel>Fight card</SectionLabel>
            <h2 className={H2_SPLIT}>Head-to-head, one click away</h2>
            <Link
              to="/compare"
              search={{ a: "oven-sh/bun", b: "nodejs/node" }}
              className="fx-spot group mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 border border-border bg-background p-6 transition-colors hover:border-hot"
            >
              <span className="fx-side-a min-w-0">
                <span className="label-mono text-muted-foreground">Side A</span>
                <span className="block truncate font-display text-lg font-bold">oven-sh/bun</span>
              </span>
              <Swords className="fx-vs size-8 text-hot" />
              <span className="fx-side-b min-w-0 text-right">
                <span className="label-mono text-muted-foreground">Side B</span>
                <span className="block truncate font-display text-lg font-bold">nodejs/node</span>
              </span>
            </Link>
            <p className="mt-3 text-sm text-muted-foreground">
              Any two public repositories work — type owner/name on the Compare page.
            </p>
          </div>
          <div className="min-w-0">
            <SectionLabel>Command palette</SectionLabel>
            <h2 className={H2_SPLIT}>Jump to any repository</h2>
            <button
              type="button"
              onClick={openPalette}
              className="fx-spot mt-6 flex w-full items-center gap-3 border border-border bg-background p-6 text-left transition-colors hover:border-signal"
            >
              <Search className="size-6 shrink-0 text-signal" />
              <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">
                Search repos, or type owner/name…
              </span>
              <kbd className="label-mono shrink-0 border border-border px-2 py-1">/</kbd>
            </button>
            <p className="mt-3 text-sm text-muted-foreground">
              Press <kbd className="font-mono">/</kbd> or <kbd className="font-mono">⌘K</kbd>{" "}
              anywhere.
            </p>
          </div>
        </div>
      </section>

      {/* Formulas + FAQ */}
      <section {...chapter("method")} className="relative scroll-mt-20 overflow-hidden">
        <div className="fx-bg fx-blueprint" aria-hidden="true" />
        <div className={`relative ${WRAP} grid grid-cols-1 gap-12 ${PAD} md:grid-cols-2`}>
          <ChapterHead id="method" />
          <div className="min-w-0">
            <SectionLabel>Transparent methodology</SectionLabel>
            <h2 className={H2_SPLIT}>Formulas, in the open</h2>
            <div className="mt-6 divide-y divide-border border border-border">
              {[
                ["Momentum", "3·v_1h + 1.5·v_24h + 0.5·v_7d"],
                ["Velocity", "(stars_now − stars_then) / stars_then × 100"],
                ["Builder ratio", "forks / stars × 100"],
                ["PQC readiness", "100 − 20·vulnerable + 25·ML-KEM + 25·ML-DSA ± libraries"],
              ].map(([name, formula]) => (
                <div key={name} className="bg-background p-4">
                  <p className="label-mono text-signal">{name}</p>
                  <code className="mt-1 block break-words font-mono text-sm">{formula}</code>
                </div>
              ))}
            </div>
            <Link
              to="/docs"
              className="label-mono mt-4 inline-flex items-center gap-2 text-signal hover:text-foreground"
            >
              Full methodology <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <div className="min-w-0">
            <SectionLabel>Developer FAQ</SectionLabel>
            <h2 className={H2_SPLIT}>Honest answers</h2>
            <Accordion type="single" collapsible className="mt-4">
              {FAQ.map(([q, a]) => (
                <AccordionItem key={q} value={q}>
                  <AccordionTrigger className="text-left font-display text-sm font-medium">
                    {q}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section data-reveal="rise" className={WRAP}>
        <div className="border border-signal bg-signal p-8 text-primary-foreground sm:p-14">
          <h2 className="font-display text-4xl font-black uppercase leading-none sm:text-7xl">
            Catch it while it's a blip.
          </h2>
          <p className="mt-4 max-w-xl text-base font-medium">
            Measured signals, honest history, zero noise.
          </p>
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
