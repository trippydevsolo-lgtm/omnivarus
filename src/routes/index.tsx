import { RouteError } from "@/components/route-states";
import { RecentStrip } from "@/components/recent-strip";
import { ChapterHead, ChapterRail, CountUp } from "@/components/landing-fx";
import { useLandingFx } from "@/hooks/use-landing-fx";
import { chapter, stagger } from "@/lib/landing-fx";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check, Search, ShieldCheck } from "lucide-react";
import { lazy, useState, type ReactNode } from "react";

import heroImage from "@/assets/hero-monolith.webp";
import { firstCallDay } from "@/lib/early";
import { DocsLink, StateBox, Tile, TileGrid } from "@/components/kit";
import { HeroFeed } from "@/components/hero-feed";
import { LazyInView } from "@/components/lazy-in-view";
import { QdayTopThree } from "@/components/qday-top-three";
import { HeroDossier } from "@/components/hero-dossier";
import { TopThree } from "@/components/top-three";
import { hueStyle, RepoLine, SectionLabel } from "@/components/repo-bits";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { overviewQuery, signalCountsQuery } from "@/lib/radar.queries";
import { CALL_THRESHOLD, PARTS, WARMUP_DAYS, type PartKey } from "@/lib/early";
import { SECTOR_NAMES } from "@/lib/sectors";
import { formatCompact } from "@/lib/signals";

import { msg, useT } from "@/i18n";
const SECTOR_COUNT = SECTOR_NAMES.length;

// The open-source section is near the foot of the page: its code loads only when it is near.
const OpenSource = lazy(() =>
  import("@/components/open-source").then((m) => ({ default: m.OpenSource })),
);

// The radar sits below the fold, so its code loads only when the visitor scrolls near it.
const RadarScope = lazy(() =>
  import("@/components/radar-scope").then((m) => ({ default: m.RadarScope })),
);

const EARLY_COPY: Record<PartKey, string> = {
  accel: msg("Today's star gain against a usual day, and growth over the week."),
  forks: msg("Builders copying the code, relative to the forks it already had."),
  contributors: msg("Authors whose first commit landed in the last two weeks."),
  heartbeat: msg("Commits this week: the code has to be moving too."),
  notable: msg("Recent stargazers with 1,000 or more followers."),
  hn: msg("Points on Hacker News stories that link to the repo."),
};

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(overviewQuery),
  head: () => ({
    links: [{ rel: "preload", as: "image", href: heroImage, fetchPriority: "high" }],
    meta: [
      { title: "Omnivarus — the intelligence behind what's next" },
      {
        name: "description",
        content: `A live radar for open source. Omnivarus sweeps ${SECTOR_COUNT} developer sectors on GitHub, measures star velocity and ranks the repos gaining momentum right now.`,
      },
      { property: "og:title", content: "Omnivarus — the intelligence behind what's next" },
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
    <RouteError reset={reset}>{msg("Telemetry is unavailable. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: () => null,
});

const WRAP = "mx-auto max-w-[100rem] px-4 sm:px-6";
const H2 = "mt-2 font-display text-4xl font-black uppercase leading-[0.95] sm:text-6xl";
const H2_SPLIT = "mt-2 font-display text-3xl font-black uppercase leading-[0.95] sm:text-4xl";
const PAD = "py-24 sm:py-28";
const LEAD = "mt-4 max-w-2xl text-muted-foreground";

const SIGNALS = [
  [
    "BREAKOUT",
    msg("Measured momentum 25 or more"),
    msg("Recorded stars are arriving far faster than normal. Never given from an estimate."),
  ],
  [
    "CLIMBING",
    msg("Momentum 5 or more"),
    msg("Clearly accelerating. Worth a look before it gets loud."),
  ],
  [
    "STEADY",
    msg("Momentum under 5"),
    msg("Healthy and predictable. Most of open source lives here."),
  ],
  [
    "COOLING",
    msg("Measured 24h drop"),
    msg("Stars went down over a measured day. Never shown from an estimate."),
  ],
] as const;

const DOSSIER = [
  msg("Momentum and 1h / 24h / 7d velocity, measured or marked ≈"),
  msg(
    "Interactive star history on a true time axis: 24H, 7D, 30D, 90D, 1Y and All, with every snapshot readable",
  ),
  msg("Star integrity: do commits and forks back the stars up?"),
  msg("Anomaly radar for patterns worth a second look"),
  msg("Maintainer concentration, license tier and hygiene checks"),
  msg("Quick-launch commands, a sector rival fight card and a discussion"),
] as const;

const SCAN_CHECKS = [
  [msg("Vulnerable algorithms"), msg("RSA, ECDSA / ECDH and Curve25519 in code and dependencies.")],
  [msg("Readiness score"), msg("Does the repo already speak ML-KEM or ML-DSA?")],
  [msg("Migration guide"), msg("A suggested replacement for every finding.")],
  [msg("Other risks"), msg("Advisories, vulnerable dependencies, missing policy, stale code.")],
] as const;

const FAQ = [
  [
    msg("Is velocity always measured?"),
    msg(
      "No. A ≈ prefix marks an estimate from the repo's lifetime star rate. It is replaced by a measured value once Omnivarus holds a snapshot old enough for that window.",
    ),
  ],
  [
    msg('Why do some numbers say "warming up"?'),
    msg(
      "Omnivarus only trusts growth it has recorded itself. A window shows as warming up until enough snapshots exist to measure it.",
    ),
  ],
  [
    msg("Does a high builder ratio prove production use?"),
    msg(
      "No. Forks relative to stars is an audience-shape clue only. Forks show copying activity, not verified usage.",
    ),
  ],
  [
    msg("Are license tiers legal advice?"),
    msg(
      "No. They are a first-pass grouping of the license each repository declares. Always read the actual license text and the terms of its dependencies.",
    ),
  ],
  [
    msg("Is every GitHub repository tracked?"),
    msg(
      "No. Omnivarus keeps a discovery catalogue across {sectors} sectors. Any other public repository can be pulled in on demand from search or Compare.",
    ),
  ],
  [
    msg("Is the post-quantum scanner an audit?"),
    msg(
      "No. It matches algorithm and library names in GitHub's code index and dependency list. Treat it as triage that tells you where to look first.",
    ),
  ],
] as const;

const REPO_RE = /^([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})$/;

/** The one search box: owner/name opens that dossier, anything else searches the screener. */
function HeroSearch() {
  const tr = useT();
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
        <span className="sr-only">{tr("Search repositories")}</span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={tr("Repo, topic or owner")}
          autoComplete="off"
          spellCheck={false}
          className="h-14 min-w-0 flex-1 bg-transparent font-mono text-sm outline-hidden placeholder:text-muted-foreground sm:text-base"
        />
      </label>
      <button
        type="submit"
        className="bg-signal px-5 font-display text-sm font-bold uppercase text-primary-foreground sm:px-8"
      >
        {tr("Scan")}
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
    title: msg("Find what is rising"),
    text: msg(
      "A ranked radar and a filterable screener show which projects are gaining stars fastest right now, by sector, language or license.",
    ),
    to: "/screener",
    cta: msg("Open the screener"),
  },
  {
    title: msg("Check before you trust"),
    text: msg(
      "Every project has a dossier: star history, whether commits and forks back the stars up, who maintains it and its license. Compare up to four side by side.",
    ),
    to: "/compare",
    cta: msg("Compare repos"),
  },
  {
    title: msg("See calls with receipts"),
    text: msg(
      "An Early Signal score from 0 to 100 flags likely breakouts. Each call is logged with a date and checked 7 and 30 days later, hits and misses alike.",
    ),
    to: "/calls",
    cta: msg("See the track record"),
  },
  {
    title: msg("Test the cryptography"),
    text: msg(
      "A free scanner checks any public project for encryption that quantum computers will break, and suggests what to replace it with.",
    ),
    to: "/scanner",
    cta: msg("Open the scanner"),
  },
] as const;

function Index() {
  const tr = useT();
  const { data } = useSuspenseQuery({ ...overviewQuery, initialData: Route.useLoaderData() });
  const { overview, top, fresh, record } = data;
  // Once the site-wide warm-up has passed, the date is history: say Calls are open instead.
  const warmupOver =
    data.since !== null && Date.parse(data.since) + WARMUP_DAYS * 86_400_000 <= Date.now();
  const firstCall = warmupOver ? null : firstCallDay(data.since);
  const pct = (hits: number, checked: number) => `${Math.round((hits / checked) * 100)}%`;
  const empty = overview.repos === 0;
  const leader = top[0];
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
  const [allSectors, setAllSectors] = useState(false);
  const rankedSectors = [...SECTOR_NAMES].sort(
    (a, b) => (sectorMap.get(b)?.count ?? 0) - (sectorMap.get(a)?.count ?? 0),
  );
  const shownSectors = allSectors ? rankedSectors : rankedSectors.slice(0, 8);
  useLandingFx();
  const hitRate = (
    <>
      <Link
        to="/calls"
        className="flex flex-wrap items-baseline gap-x-5 gap-y-1 border-l-2 border-signal px-4 py-2 hover:bg-accent/40"
      >
        <span className="label-mono text-signal">{tr("Called it hit rate")}</span>
        {record.calls === 0 ? (
          <span className="text-sm text-foreground/85">
            {warmupOver
              ? tr("Calls are open: no repo has crossed the line yet")
              : firstCall
                ? tr("First call possible {firstCall}", { firstCall })
                : tr("First call possible after 7 days of readings")}
          </span>
        ) : (
          <>
            <span className="text-sm">
              <span className="num text-base text-foreground">
                {record.checked7 > 0 ? pct(record.hits7, record.checked7) : tr("Warming up")}
              </span>{" "}
              <span className="text-muted-foreground">
                {tr("7-day · {checked7} checked", { checked7: record.checked7 })}
              </span>
            </span>
            <span className="text-sm">
              <span className="num text-base text-foreground">
                {record.checked30 > 0 ? pct(record.hits30, record.checked30) : tr("Warming up")}
              </span>{" "}
              <span className="text-muted-foreground">
                {tr("30-day · {checked30} checked", { checked30: record.checked30 })}
              </span>
            </span>
            <span className="text-sm text-muted-foreground">
              {record.calls} {record.calls === 1 ? "call" : "calls"} {tr("logged")}
            </span>
          </>
        )}
        <span className="label-mono ml-auto text-muted-foreground">{tr("Track record →")}</span>
      </Link>
      <DocsLink to="called-it" className="mt-1">
        {tr("How calls and hit rates work")}
      </DocsLink>
    </>
  );

  return (
    <>
      <ChapterRail />
      {/* Hero: the promise, one search box and the numbers, beside a live dossier of the loudest blip */}
      <section className="relative overflow-hidden border-b border-border">
        <img
          src={heroImage}
          alt=""
          width={1280}
          height={720}
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-right opacity-15"
        />
        <div className="absolute inset-0 bg-linear-to-r from-background via-background/95 to-background/80" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-background to-transparent" />
        <div
          className={`relative ${WRAP} grid grid-cols-1 gap-x-10 gap-y-12 pb-14 pt-12 md:pb-16 md:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] xl:grid-cols-[14rem_minmax(0,1fr)_minmax(0,27rem)] 2xl:grid-cols-[17rem_minmax(0,1fr)_minmax(0,32rem)] 2xl:gap-x-14`}
        >
          <div className="min-w-0 xl:order-2">
            <p className="label-mono text-signal">
              {tr("The intelligence behind what's next · free · no account needed")}
            </p>
            <h1 className="mt-4 max-w-4xl font-display text-[clamp(1.5rem,9.2vw,2.25rem)] font-black sm:text-[clamp(2.25rem,6vw,4.5rem)] uppercase leading-[0.95] tracking-tight lg:text-[clamp(2.5rem,4.4vw,3.75rem)] xl:text-[clamp(2rem,3.1vw,3.5rem)]">
              {tr("See the next breakout repo")}{" "}
              <span className="text-signal">{tr("before everyone else.")}</span>
            </h1>
            <p className="mt-5 text-base text-foreground/85 sm:text-lg">
              {tr("Rising GitHub projects, measured every hour.")}
            </p>
            <HeroSearch />
            <p className="label-mono mt-3 hidden flex-wrap items-center gap-x-4 gap-y-0 text-muted-foreground sm:flex">
              <span>{tr("Or jump in:")}</span>
              <Link
                to="/screener"
                className="inline-flex min-h-8 items-center text-foreground/85 hover:text-signal"
              >
                {tr("Full screener")}
              </Link>
              <Link
                to="/sector/$name"
                params={{ name: "AI & Agents" }}
                className="inline-flex min-h-8 items-center text-foreground/85 hover:text-signal"
              >
                {tr("AI & Agents")}
              </Link>
              <Link
                to="/sector/$name"
                params={{ name: "Rust" }}
                className="inline-flex min-h-8 items-center text-foreground/85 hover:text-signal"
              >
                {tr("Rust")}
              </Link>
              <Link
                to="/calls"
                className="inline-flex min-h-8 items-center text-foreground/85 hover:text-signal"
              >
                {tr("Track record")}
              </Link>
              <Link
                to="/scanner"
                className="inline-flex min-h-8 items-center text-foreground/85 hover:text-signal"
              >
                {tr("Post-quantum scanner")}
              </Link>
            </p>
            <TileGrid className="mt-10 grid-cols-2 md:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
              <Tile
                label={tr("Repos on the radar")}
                value={overview.repos.toLocaleString("en-US")}
                pending={empty}
              />
              <Tile
                label={tr("Stars monitored")}
                value={formatCompact(overview.stars)}
                pending={empty}
              />
              <Tile label={tr("Signal sectors")} value={SECTOR_COUNT} />
              <Tile
                label={tr("24h velocity measured")}
                info="measured"
                value={`${Math.round(measuredShare * 100)}%`}
                pending={measuredShare < 0.5}
                hint={
                  measuredShare < 0.5 ? tr("Needs a full day of snapshots") : tr("Of tracked repos")
                }
              />
            </TileGrid>
            <div className="mt-6 xl:hidden">{hitRate}</div>
          </div>

          <HeroFeed
            top={top}
            fresh={fresh}
            calls={record.calls}
            callsNote={
              warmupOver
                ? tr("Calls open · none yet")
                : firstCall
                  ? tr("First call possible {firstCall}", { firstCall })
                  : tr("First call after 7 days")
            }
          />

          <div className="min-w-0 lg:self-start xl:order-3">
            {leader ? (
              <HeroDossier repo={leader} />
            ) : (
              <StateBox kind="warming">
                {tr("First sweep in progress — the loudest blip appears here within a minute.")}
              </StateBox>
            )}
            <div className="mt-6 hidden xl:block">{hitRate}</div>
          </div>
        </div>
      </section>

      {/* Top 3 blips: the three loudest repos from the rows the hero already loaded */}
      <TopThree
        repos={top.slice(0, 3)}
        readAt={
          top
            .slice(0, 3)
            .map((r) => r.fetched_at)
            .sort()
            .at(-1) ?? null
        }
      />

      <RecentStrip className={`${WRAP} pt-8`} />

      {/* What Omnivarus is, in plain words */}
      <section {...chapter("what")} className={`scroll-mt-20 ${WRAP} ${PAD}`}>
        <ChapterHead id="what" />
        <Head label={tr("What is Omnivarus")} title={tr("A radar for open-source code")}>
          {tr("Omnivarus is a free website that watches")}{" "}
          {overview.repos > 0 ? overview.repos.toLocaleString("en-US") : tr("thousands of")}{" "}
          {tr(
            "public code projects (repositories) on GitHub across {SECTOR_COUNT} sectors. Every hour it records their stars, forks and commits, so it can show which projects are really speeding up, before they reach the trending lists. It is made for developers, investors and writers who want to know what is rising while it is still small.",
            { SECTOR_COUNT },
          )}
        </Head>
        <ol className="mt-12 grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {OFFERS.map((o, i) => (
            <li key={o.title} className="fx-spot flex flex-col border-t border-signal/40 pt-5">
              <p className="num text-sm text-signal">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-3 font-display text-lg font-bold">{tr(o.title)}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{tr(o.text)}</p>
              <Link
                to={o.to}
                className="label-mono mt-5 inline-flex min-h-11 items-center gap-2 text-signal hover:text-foreground"
              >
                {tr(o.cta)} <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted-foreground">
          {tr("Also here:")}{" "}
          <Link to="/authors" className="text-signal underline underline-offset-4">
            {tr("builder profiles")}
          </Link>
          {tr(", the")}{" "}
          <Link to="/graph" className="text-signal underline underline-offset-4">
            {tr("builder graph")}
          </Link>
          ,{" "}
          <Link to="/community" className="text-signal underline underline-offset-4">
            {tr("community rooms")}
          </Link>
          , a{" "}
          <Link to="/watchlist" className="text-signal underline underline-offset-4">
            {tr("watchlist")}
          </Link>{" "}
          {tr("and the")}{" "}
          <Link to="/qday" className="text-signal underline underline-offset-4">
            {tr("Q-Day clock")}
          </Link>
          {tr(". Signals are not advice and scans are not security audits.")}{" "}
          <Link to="/disclaimer" className="text-signal underline underline-offset-4">
            {tr("Read the disclaimer")}
          </Link>
          .
        </p>
      </section>

      {/* The live radar, moved out of the hero into its own chapter */}
      <section
        {...chapter("radar", "ping")}
        className="relative scroll-mt-20 overflow-hidden border-y border-border bg-surface"
      >
        <div
          className={`relative ${WRAP} grid grid-cols-1 gap-10 ${PAD} lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center`}
        >
          <ChapterHead id="radar" />
          <div className="min-w-0">
            <SectionLabel>{tr("Live radar")}</SectionLabel>
            <h2 className={H2}>{tr("Every blip, on one scope")}</h2>
            <p className={LEAD}>
              {tr(
                "The top movers right now, plotted by sector. The closer a blip sits to the centre, the more momentum it has. Filter by sector, switch to a list, or freeze the sweep to read it.",
              )}
            </p>
            {/* The four signal labels, counted live across every tracked repo */}
            <ol
              aria-label={tr("Signal labels across every tracked repo")}
              className="mt-8 grid grid-cols-2 border-l border-t border-border"
            >
              {SIGNALS.map(([label, rule]) => (
                <li
                  key={label}
                  className={`border-b border-r border-border bg-background p-4 ${label === "BREAKOUT" ? "hot-row" : ""}`}
                >
                  <p
                    className={`num text-3xl ${label === "BREAKOUT" ? "text-hot" : label === "CLIMBING" ? "text-signal" : "text-foreground"}`}
                  >
                    {signalCount(label)}
                  </p>
                  <h3 className="mt-2 font-display text-sm font-bold">{label}</h3>
                  <p className="label-mono mt-1 text-muted-foreground">{tr(rule)}</p>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-muted-foreground">
              {counts
                ? tr("Counted across all {total} tracked repos, updated as readings come in.", {
                    total: counts.total.toLocaleString("en-US"),
                  })
                : tr("Counted across every tracked repo, updated as readings come in.")}
            </p>
            <DocsLink to="labels" className="mt-4">
              {tr("How labels work / why Breakout can be 0")}
            </DocsLink>
          </div>
          <div className="mx-auto w-full min-w-0 max-w-[44rem]">
            {top.length === 0 ? (
              <StateBox kind="warming">
                {tr("First sweep in progress — contacts appear within a minute.")}
              </StateBox>
            ) : (
              <LazyInView fallback={<div className="aspect-square w-full" aria-hidden="true" />}>
                <RadarScope repos={top} />
              </LazyInView>
            )}
          </div>
        </div>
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
            <SectionLabel>{tr("Early Signal")}</SectionLabel>
            <h2 className={H2}>{tr("Flagged before it trended")}</h2>
            <p className={LEAD}>
              {tr(
                "Every tracked repo gets an Early Signal from 0 to 100, with a direction and a confidence. When one crosses {CALL_THRESHOLD}, Omnivarus logs a dated call in public — then shows what happened 7 and 30 days later, hits and misses alike.",
                { CALL_THRESHOLD },
              )}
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
                    {tr(EARLY_COPY[p.key])}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-muted-foreground">
              {tr(
                "A signal, not advice. A score stays “warming up” until a repo has {WARMUP_DAYS} days of readings.",
                { WARMUP_DAYS },
              )}
            </p>
            <Link to="/calls" className="btn-solid mt-5 gap-2">
              {tr("See the track record")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="min-w-0">
            <SectionLabel>{tr("Top 5 right now")}</SectionLabel>
            <h2 className={H2}>{tr("Loudest signals")}</h2>
            <div className="mt-6 border border-signal">
              {top.length === 0 ? (
                <StateBox kind="warming" className="border-0">
                  {tr("First sweep in progress — contacts appear within a minute.")}
                </StateBox>
              ) : (
                top
                  .slice(0, 5)
                  .map((repo, i) => <RepoLine key={repo.id} repo={repo} rank={i + 1} />)
              )}
            </div>
            <Link
              to="/screener"
              className="label-mono mt-4 inline-flex min-h-11 items-center gap-2 text-signal hover:text-foreground"
            >
              {tr("View full screener")} <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Sectors */}
      <section {...chapter("sectors")} className="scroll-mt-20 border-y border-border bg-surface">
        <div className={`${WRAP} ${PAD}`}>
          <ChapterHead id="sectors" />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <SectionLabel>{tr("{SECTOR_COUNT}-sector ecosystem", { SECTOR_COUNT })}</SectionLabel>
              <h2 className={H2}>{tr("Pick your band")}</h2>
            </div>
            <p className="label-mono text-muted-foreground">
              {overview.repos.toLocaleString("en-US")} {tr("repos tracked")}
            </p>
          </div>
          <p className={LEAD}>
            {tr(
              "The busiest sectors right now. Each has its own page: the loudest repos, languages, licenses, topics and a room to talk.",
            )}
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
                    {tr("repos")}
                    {s && s.momentum >= 0.05 ? ` · avg ${s.momentum.toFixed(1)}` : ""}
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
            {allSectors
              ? tr("Show fewer sectors")
              : tr("Show all {sectorCount} sectors", { sectorCount: SECTOR_COUNT })}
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
          <SectionLabel>{tr("Every repo gets a dossier")}</SectionLabel>
          <h2 className={H2}>{tr("Past the star count")}</h2>
          <p className={LEAD}>
            {tr(
              "Stars are easy to count and easy to misread. A dossier puts them next to the things that should move with them.",
            )}
          </p>
          <ul className="mt-8 space-y-3">
            {DOSSIER.map((line) => (
              <li key={line} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm">
                <Check className="mt-0.5 size-4 text-signal" aria-hidden="true" />
                <span>{tr(line)}</span>
              </li>
            ))}
          </ul>
          {leader ? (
            <Link
              to="/repo/$owner/$name"
              params={{ owner: leader.owner, name: leader.name }}
              className="mt-8 inline-flex items-center gap-2 border border-signal px-5 py-3 font-display text-sm font-bold uppercase text-signal hover:bg-signal hover:text-primary-foreground"
            >
              {tr("Open a live dossier")} <ArrowRight className="size-4" />
            </Link>
          ) : null}
        </div>
        <div
          className="fx-unfold min-w-0 border border-border bg-surface p-5 sm:p-8"
          aria-hidden="true"
        >
          <p className="label-mono text-muted-foreground">{tr("Do the stars hold up?")}</p>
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
          <p className="label-mono mt-3 text-muted-foreground">
            {tr("Trending streak · illustration")}
          </p>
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
          <SectionLabel>{tr("Post-quantum scanner · free")}</SectionLabel>
          <h2 className="mt-2 max-w-4xl font-display text-4xl font-black uppercase leading-none sm:text-7xl">
            {tr("Will your stack survive")} <span className="text-hot">{tr("Q-day?")}</span>
          </h2>
          <p className={LEAD}>
            {tr(
              "Quantum computers will break RSA and elliptic-curve cryptography. Point the scanner at any public repository and see where it is exposed and what to swap in.",
            )}
          </p>
          <ol className="mt-10 grid grid-cols-1 border-l border-t border-border sm:grid-cols-2 lg:grid-cols-4">
            {SCAN_CHECKS.map(([title, text], i) => (
              <li key={title} className="fx-spot border-b border-r border-border bg-background p-6">
                <p className="font-display text-4xl font-black text-outline">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-4 font-display text-lg font-bold">{tr(title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{tr(text)}</p>
              </li>
            ))}
          </ol>
          <Link
            to="/scanner"
            className="mt-8 inline-flex items-center gap-2 bg-signal px-6 py-4 font-display text-sm font-bold uppercase text-primary-foreground transition-transform hover:-translate-y-0.5"
          >
            <ShieldCheck className="size-4" /> {tr("Open the scanner")}
          </Link>
          <LazyInView fallback={<div className="mt-16 min-h-[44rem]" aria-hidden="true" />}>
            <QdayTopThree />
          </LazyInView>
        </div>
      </section>

      {/* Open source: the repo, contributors, ways to help */}
      <section
        {...chapter("open", "steps")}
        className="relative scroll-mt-20 overflow-hidden border-y border-border bg-surface"
      >
        <div className="fx-bg fx-nodes" aria-hidden="true" />
        <div className={`relative ${WRAP} ${PAD}`}>
          <ChapterHead id="open" />
          <SectionLabel>{tr("Open source · AGPL-3.0")}</SectionLabel>
          <h2 className={H2}>
            {tr("Built in the open.")}{" "}
            <span className="text-signal">{tr("Build it with us.")}</span>
          </h2>
          <p className={`${LEAD} mb-10`}>
            {tr(
              "Omnivarus is one person's project with the code on GitHub. Bug reports, docs fixes, feature ideas and pull requests all make it better.",
            )}
          </p>
          <LazyInView fallback={<div className="min-h-[34rem]" aria-hidden="true" />}>
            <OpenSource />
          </LazyInView>
        </div>
      </section>

      {/* Formulas + FAQ */}
      <section {...chapter("method")} className="relative scroll-mt-20 overflow-hidden">
        <div className="fx-bg fx-blueprint" aria-hidden="true" />
        <div className={`relative ${WRAP} grid grid-cols-1 gap-12 ${PAD} md:grid-cols-2`}>
          <ChapterHead id="method" />
          <div className="min-w-0">
            <SectionLabel>{tr("Transparent methodology")}</SectionLabel>
            <h2 className={H2_SPLIT}>{tr("Formulas, in the open")}</h2>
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
              {tr("Full methodology")} <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <div className="min-w-0">
            <SectionLabel>{tr("Developer FAQ")}</SectionLabel>
            <h2 className={H2_SPLIT}>{tr("Honest answers")}</h2>
            <Accordion type="single" collapsible className="mt-4">
              {FAQ.map(([q, a]) => (
                <AccordionItem key={q} value={q}>
                  <AccordionTrigger className="text-left font-display text-sm font-medium">
                    {tr(q)}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">
                    {tr(a, { sectors: SECTOR_COUNT })}
                  </AccordionContent>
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
            {tr("Catch it while it's a blip.")}
          </h2>
          <p className="mt-4 max-w-xl text-base font-medium">
            {tr("Measured signals, honest history, zero noise.")}
          </p>
          <Link
            to="/screener"
            className="mt-8 inline-flex items-center gap-2 bg-background px-6 py-4 font-display text-sm font-bold uppercase text-foreground transition-transform hover:-translate-y-0.5"
          >
            {tr("Explore the radar")} <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
