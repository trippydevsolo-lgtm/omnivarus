import { RouteError } from "@/components/route-states";
import { parseRepoRef } from "@/lib/repo-ref";
import { ChapterRail, RadarBackdrop } from "@/components/landing-fx";
import { useLandingFx } from "@/hooks/use-landing-fx";
import {
  chapter,
  chapterNumber,
  rankByEarlySignal,
  stagger,
  type ChapterId,
} from "@/lib/landing-fx";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check, Search, ShieldCheck } from "lucide-react";
import { lazy, useState, type ReactNode } from "react";

import { firstCallDay, rateText } from "@/lib/early";
import { starPath } from "@/lib/hero-dossier";
import type { RepoRow } from "@/lib/radar.queries";
import { DocsLink, StateBox } from "@/components/kit";
import { LandingCalledIt, type HitRecord } from "@/components/landing-called";
import { SafeChecklist } from "@/components/landing-safe";
import { LandingFaqAnswer, LandingTools } from "@/components/landing-tools";
import { LANDING_FAQ_ADVICE, LANDING_FAQ_FAKE } from "@/lib/landing-tools";
import { shareImage, previewText } from "@/lib/feeds";
import { HeroStats, HeroWindow } from "@/components/hero-window";
import { LazyInView } from "@/components/lazy-in-view";
import { QdayTopThree } from "@/components/qday-top-three";
import { SectorHeatBoard, SectorHeatGrid } from "@/components/sector-heat";
import { SectionLabel } from "@/components/repo-bits";
import { EarlyTopRow } from "@/components/landing-top";
import { tagFor } from "@/lib/landing-top";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { overviewQuery, signalCountsQuery } from "@/lib/radar.queries";
import { CALL_MIN_CONFIDENCE, CALL_THRESHOLD, PARTS, WARMUP_DAYS, type PartKey } from "@/lib/early";
import { SECTOR_NAMES } from "@/lib/sectors";

import { msg, useT, useNum, useI18n } from "@/i18n";
import { day } from "@/components/call-receipt";
import { formatMomentum } from "@/lib/signals";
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

// The home route draws its own preview picture (/api/public/og/home): the hosting fallback was a
// shrunken screenshot of the whole page, unreadable in a shared link.
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(overviewQuery),
  head: () => ({
    meta: [
      { title: "Omnivarus — the intelligence behind what's next" },
      {
        name: "description",
        content:
          "Free radar for GitHub open source: hourly measured growth, dated Early Signal Calls with every hit and miss, safety checks (not audits) and builder profiles.",
      },
      {
        property: "og:title",
        content: previewText("Omnivarus — the intelligence behind what's next"),
      },
      {
        property: "og:description",
        content: previewText(
          "Free radar for GitHub open source: hourly measured growth, dated Early Signal Calls with every hit and miss, safety checks (not audits) and builder profiles.",
        ),
      },
      { property: "og:type", content: "website" },
      ...shareImage(
        "/api/public/og/home",
        "Omnivarus: see the next breakout repo before everyone else",
      ),
    ],
  }),
  component: Index,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>{msg("Telemetry is unavailable. Try again shortly.")}</RouteError>
  ),
  notFoundComponent: () => null,
});

const WRAP = "mx-auto max-w-[100rem] px-4 sm:px-6";
// Phones get a step smaller than display-xl so most section titles fit in 3 to 4 lines, not 5 to 8.
const H2 = "display-xl mt-2 uppercase max-sm:text-[1.75rem]";
const H2_SPLIT = "display-lg mt-2 uppercase";
// No rules or bands between chapters (1 Jan 2027 V3 pass): space alone separates them.
// Phones keep tight gaps; wide screens get a little more air. Trimmed 2 Jan 2027: at lg:py-40 two
// chapters sat 320px apart, most of a laptop screen of empty black.
const PAD = "py-12 sm:py-16 lg:py-16 2xl:py-20";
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
  msg("Overview: should you adopt it? Upkeep, releases, license and warnings, answered first"),
  msg(
    "Momentum and 1h / 24h / 7d velocity, measured or marked ≈, with star history on a true time axis",
  ),
  msg("People & risk: how fast pull requests merge and issues close, and who it depends on"),
  msg(
    "Code: clone and install commands, where the tests live, size, dependencies and agent-ready files",
  ),
  msg("Trust & security: star integrity, anomaly radar, malware guard and supply-chain checks"),
  msg("Rivals that share its topics, and a discussion for every repo"),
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
      "No. Omnivarus keeps a discovery catalogue across {sectors} sectors. Signed-in members can add any other public repository from its dossier page.",
    ),
  ],
  [
    msg("Is the post-quantum scanner an audit?"),
    msg(
      "No. It matches algorithm and library names in GitHub's code index and dependency list. Treat it as triage that tells you where to look first.",
    ),
  ],
  [LANDING_FAQ_FAKE.q, LANDING_FAQ_FAKE.a],
  [LANDING_FAQ_ADVICE.q, LANDING_FAQ_ADVICE.a],
] as const;

/** The one search box: owner/name opens that dossier, anything else searches the screener. */
function HeroSearch() {
  const tr = useT();
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  return (
    <form
      role="search"
      className="mt-8 grid w-full max-w-2xl grid-cols-[minmax(0,1fr)_auto] text-start border border-signal bg-background/90 backdrop-blur-sm focus-within:glow-signal"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        const direct = parseRepoRef(q);
        if (direct) {
          void navigate({
            to: "/repo/$owner/$name",
            params: { owner: direct.owner, name: direct.name },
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
          name="q"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={tr("Repo, topic or owner")}
          autoComplete="off"
          spellCheck={false}
          className="h-14 min-w-0 flex-1 bg-transparent font-mono text-sm outline-hidden placeholder:text-muted-foreground sm:text-base"
        />
      </label>
      <button type="submit" className="btn-solid btn-lg min-h-0 sm:px-8">
        {tr("Scan")}
      </button>
    </form>
  );
}

/** Two-tone chapter title: the claim in full white, a quieter second line in grey on its own line. */
function Title2({
  text,
  muted,
  className = H2,
}: {
  text: string;
  muted?: string | undefined;
  className?: string;
}) {
  return (
    <h2 className={className}>
      {text}
      {muted ? (
        <>
          {" "}
          <span className="block text-muted-foreground">{muted}</span>
        </>
      ) : null}
    </h2>
  );
}

/** Centered section heading (1 Jan 2027): two-tone title, no label above it (the heading names the section) and a short lead, in the middle
 * of the page like the hero. Cards, lists and long text below it stay start-aligned. */
function CenterHead({
  title,
  children,
  className = "",
}: {
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mx-auto flex max-w-5xl flex-col items-center text-center text-balance ${className}`}
    >
      {title}
      {children ? <p className="mt-4 max-w-2xl text-muted-foreground">{children}</p> : null}
    </div>
  );
}

const OFFERS = [
  {
    title: msg("Find what is rising"),
    text: msg(
      "A ranked radar and a filterable screener show which projects are growing, measured hourly from stars, forks and commits, by sector, language or license.",
    ),
    to: "/screener",
    cta: msg("Open the screener"),
  },
  {
    title: msg("Check before you trust"),
    text: msg(
      "Every project has a dossier: star history, whether commits and forks back the stars up, who maintains it and its license. Each dossier runs a malware guard and basic safety checks: signals, not an audit. Compare up to four side by side.",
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

/**
 * A small live picture at the top of each "What it is" card, drawn from data the page already has
 * (no images to load or go stale): the leader's star line, the safety checks, the Call record and the
 * post-quantum standards. Decorative: the card text says the same thing.
 */
function OfferVisual({
  kind,
  leader,
  record,
  first30,
}: {
  kind: (typeof OFFERS)[number]["to"];
  leader: RepoRow | undefined;
  record: HitRecord;
  first30: number | null;
}) {
  const tr = useT();
  const { tag } = useI18n();
  const num = useNum();
  const box = "well flex h-24 flex-col justify-center px-3";
  if (kind === "/screener") {
    const chart = leader ? starPath(leader.spark ?? [], 200, 48) : null;
    // With no star line yet, the bar shows the leader's momentum against the Breakout line (25).
    const fill = leader ? Math.min(100, Math.max(4, (leader.momentum / 25) * 100)) : 0;
    return (
      <div className={box} aria-hidden="true">
        <p className="flex items-baseline justify-between gap-2">
          <span className="label-mono min-w-0 truncate text-foreground/85" dir="ltr">
            {leader ? `${leader.owner}/${leader.name}` : "—"}
          </span>
          {leader ? (
            <span className="num shrink-0 text-sm text-signal">
              {formatMomentum(leader) ?? "—"}
            </span>
          ) : null}
        </p>
        {chart ? (
          <svg viewBox="0 0 200 48" preserveAspectRatio="none" className="mt-2 h-10 w-full">
            <path d={chart.area} fill="var(--signal)" fillOpacity="0.12" />
            <path d={chart.line} fill="none" stroke="var(--signal)" strokeWidth="2" />
          </svg>
        ) : (
          <>
            <span className="mt-3 block h-1.5 bg-muted">
              <span className="fx-bar block h-full bg-signal" style={{ width: `${fill}%` }} />
            </span>
            <span className="label-mono mt-1.5 text-muted-foreground">
              {tr("Momentum · top riser now")}
            </span>
          </>
        )}
      </div>
    );
  }
  if (kind === "/compare") {
    return (
      <ul className={`${box} gap-1`} aria-hidden="true">
        {[tr("Malware guard"), tr("License"), tr("Security policy")].map((l) => (
          <li key={l} className="label-mono flex items-center gap-2 text-foreground/85">
            <span className="size-1.5 shrink-0 bg-signal" />
            <span className="truncate">{l}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (kind === "/calls") {
    return (
      <div className={box} aria-hidden="true">
        <p className="flex items-baseline justify-between gap-2">
          <span className="label-mono text-muted-foreground">{tr("Called it hit rate")}</span>
          <span className="num-display text-2xl text-signal">
            {rateText(record.hits7, record.checked7, tr) ?? "—"}
          </span>
        </p>
        <p className="label-mono mt-1.5 text-foreground/85">
          {tr("{hits} of {checked} hit at day 7", {
            hits: num(record.hits7),
            checked: num(record.checked7),
          })}
        </p>
        <p className="label-mono mt-0.5 text-muted-foreground">
          {record.checked30 > 0
            ? tr("{hits} of {checked} hit at day 30", {
                hits: num(record.hits30),
                checked: num(record.checked30),
              })
            : first30 !== null
              ? tr("First 30-day grade {d}", { d: day(first30, tag) })
              : tr("30-day grades after the first month")}
        </p>
      </div>
    );
  }
  return (
    <div className={`${box} gap-2`} aria-hidden="true">
      <p className="label-mono text-muted-foreground">RSA · ECDSA → </p>
      <p className="flex gap-2">
        <span className="tag text-signal">ML-KEM</span>
        <span className="tag text-signal">ML-DSA</span>
      </p>
    </div>
  );
}

function Index() {
  const num = useNum();
  const tr = useT();
  const { data } = useSuspenseQuery({ ...overviewQuery, initialData: Route.useLoaderData() });
  const { overview, top, record } = data;
  // Older saved home snapshots have no news field until the next refresh.
  const news = data.news ?? null;
  // Once the site-wide warm-up has passed, the date is history: say Calls are open instead.
  const warmupOver =
    data.since !== null && Date.parse(data.since) + WARMUP_DAYS * 86_400_000 <= Date.now();
  const firstCall = warmupOver ? null : firstCallDay(data.since);
  const empty = overview.repos === 0;
  const leader = top[0];
  // The dossier chapter's example: the loader's pick (past warm-up, with its file checks), else #2.
  const dossierRepo = top.find((r) => r.id === data.example?.id) ?? top[1] ?? null;
  const dossierLink = dossierRepo ?? leader;
  const safeRepo = dossierRepo ? { ...dossierRepo, details: data.example?.details ?? null } : null;
  // Saved home answers from before the catalogue-wide ranking fall back to the loud rows.
  const earlyTop = data.early ?? rankByEarlySignal(top);
  const earlyCalls = data.earlyCalls ?? null;
  const measuredShare = overview.repos > 0 ? overview.measured / overview.repos : 0;
  const sectorMap = new Map(overview.sectors.map((s) => [s.sector, s]));
  // Counted in the database across every tracked repo, refreshed every minute.
  const { data: counts } = useQuery({ ...signalCountsQuery, initialData: data.signals });
  const signalCount = (label: string) => {
    const n = counts
      ? counts[label.toLowerCase() as "breakout" | "climbing" | "steady" | "cooling"]
      : undefined;
    return n === undefined ? "—" : num(n);
  };
  const rankedSectors = [...SECTOR_NAMES].sort(
    (a, b) => (sectorMap.get(b)?.count ?? 0) - (sectorMap.get(a)?.count ?? 0),
  );
  const countSectors = rankedSectors.map((name) => ({
    sector: name,
    count: sectorMap.get(name)?.count ?? 0,
  }));
  useLandingFx();

  return (
    <>
      <ChapterRail />
      {/* Hero: news chip, the promise, one search box, and a product window of live views */}
      <section data-hero="" className="relative overflow-hidden">
        {/* Drawn in code, one colour: no image to download, so the headline paints first. */}
        <RadarBackdrop />
        <div
          className={`relative ${WRAP} flex flex-col items-center pb-10 pt-10 md:pb-14 md:pt-14 lg:pb-20 lg:pt-24`}
        >
          <div className="flex w-full min-w-0 max-w-6xl flex-col items-center text-center">
            {news ? (
              <Link
                to="/calls/$n"
                params={{ n: String(news.n) }}
                className="tag inline-flex min-h-8 max-w-full gap-2 text-signal hover:text-foreground"
              >
                <span className="min-w-0 truncate">
                  {news.hit && news.pct !== null
                    ? tr("Call #{n} graded: +{pct}% in 7 days", {
                        n: news.n,
                        pct: num(news.pct),
                      })
                    : tr("Call #{n} graded: missed the 7-day bar", { n: news.n })}
                </span>
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
                <span className={news.hit ? "text-signal" : "text-foreground"}>
                  {news.hit ? tr("Hit") : tr("Miss")}
                </span>
                <ArrowRight className="size-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </Link>
            ) : (
              <p className="label-mono text-signal">
                {tr("The intelligence behind what's next · free · no account needed")}
              </p>
            )}
            <h1 className="mt-5 max-w-6xl text-balance font-display text-[clamp(1.5rem,9.2vw,2.25rem)] font-black uppercase leading-[0.95] tracking-tight sm:text-[clamp(2.25rem,6vw,4.5rem)] lg:text-[clamp(2.5rem,4vw,4.5rem)]">
              {tr("See the next breakout repo")}{" "}
              <span className="text-signal">{tr("before everyone else.")}</span>
            </h1>
            <p className="mt-5 text-base text-foreground/85 sm:text-lg">
              {tr("Rising GitHub projects, measured every hour.")}
            </p>
            <HeroSearch />
            <p className="label-mono mt-3 hidden flex-wrap items-center justify-center gap-x-4 gap-y-0 text-muted-foreground sm:flex">
              <span className="inline-flex min-h-8 items-center gap-1.5 pe-2">
                <kbd className="kbd">/</kbd>
                {tr("to search")}
              </span>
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
          </div>
        </div>
        {/* On desktop the window sits in a full-width band whose top and bottom lines end the hero. */}
        <div className="relative lg:border-y lg:border-border lg:bg-background/70 lg:py-14">
          <div className="mx-auto w-full min-w-0 max-w-7xl px-4 pb-12 text-start sm:px-6 md:pb-16 lg:pb-0">
            <HeroWindow
              leader={leader}
              top={top}
              record={record}
              callsNote={
                warmupOver
                  ? tr("Calls open · none yet")
                  : firstCall
                    ? tr("First call possible {firstCall}", { firstCall })
                    : tr("First call after 7 days")
              }
              stats={
                <HeroStats
                  repos={overview.repos}
                  stars={overview.stars}
                  sectors={SECTOR_COUNT}
                  measuredShare={measuredShare}
                  empty={empty}
                />
              }
            />
          </div>
        </div>
      </section>

      {/* What Omnivarus is, in plain words */}
      <section {...chapter("what", "deal")} className={`scroll-mt-(--header-h) ${WRAP} ${PAD}`}>
        <CenterHead
          title={
            <Title2
              text={tr("A radar for open-source code")}
              muted={tr("Measured, not guessed.")}
            />
          }
        >
          {tr(
            "Omnivarus is a free website that watches public code projects (repositories) on GitHub across {SECTOR_COUNT} sectors. Every hour it records their stars, forks and commits, so it can show which projects are really speeding up, not just already popular. It is made for developers and writers who want to know what is rising while it is still small.",
            { SECTOR_COUNT },
          )}
        </CenterHead>
        <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {OFFERS.map((o, i) => (
            <li key={o.title} className="card fx-spot fx-deal" style={stagger(i)}>
              <span className="card-tab num" data-tone={i === 0 ? "signal" : undefined}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="flex flex-1 flex-col px-5 pt-4 pb-5">
                <OfferVisual
                  kind={o.to}
                  leader={leader}
                  record={record}
                  first30={data.first30 ?? null}
                />
                <h3 className="display-sm mt-5">{tr(o.title)}</h3>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{tr(o.text)}</p>
              </div>
              <span className="card-foot justify-end px-5 py-3">
                <Link to={o.to} className="btn-cut min-h-11">
                  {tr(o.cta)} <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </span>
            </li>
          ))}
        </ol>
        <LandingTools />
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {tr("Signals are not advice and scans are not security audits.")}{" "}
          <Link to="/disclaimer" className="text-signal underline underline-offset-4">
            {tr("Read the disclaimer")}
          </Link>
          .
        </p>
      </section>

      {/* The live radar, moved out of the hero into its own chapter */}
      <section
        {...chapter("radar", "ping")}
        className="relative scroll-mt-(--header-h) overflow-hidden"
      >
        <div className={`relative ${WRAP} flex flex-col gap-10 ${PAD}`}>
          <CenterHead
            title={
              <Title2
                text={tr("Every blip, on one scope")}
                muted={tr("Closer to the centre, faster.")}
              />
            }
          >
            {tr(
              "The top movers right now, plotted by sector. The closer a blip sits to the centre, the more momentum it has. Filter by sector, switch to a list, or freeze the sweep to read it.",
            )}
          </CenterHead>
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
          <div className="mx-auto w-full min-w-0 max-w-6xl">
            {/* The four signal labels, counted live across every tracked repo */}
            <ol
              aria-label={tr("Signal labels across every tracked repo")}
              className="card grid grid-cols-2 lg:grid-cols-4"
            >
              {SIGNALS.map(([label, rule]) => (
                <li
                  key={label}
                  className={`p-4 ${label === "BREAKOUT" ? "shadow-[-1px_-1px_0_0_var(--border),inset_3px_0_0_var(--hot),inset_56px_0_48px_-40px_color-mix(in_oklab,var(--hot)_32%,transparent)]" : "shadow-[-1px_-1px_0_0_var(--border)]"}`}
                >
                  <p
                    className={`num-display text-3xl ${label === "BREAKOUT" ? "text-hot" : label === "CLIMBING" ? "text-signal" : "text-foreground"}`}
                  >
                    {signalCount(label)}
                  </p>
                  <h3 className="mt-2 font-sans text-sm font-bold">{label}</h3>
                  <p className="label-mono mt-1 text-muted-foreground">{tr(rule)}</p>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-col items-center gap-3 text-center">
              <p className="text-xs text-muted-foreground">
                {tr("Counted across every tracked repo, updated as readings come in.")}
              </p>
              <DocsLink to="labels">{tr("How labels work / why Breakout can be 0")}</DocsLink>
            </div>
          </div>
        </div>
      </section>

      {/* Early Signal: how the score is built */}
      <section
        {...chapter("early", "early")}
        className="relative scroll-mt-(--header-h) overflow-hidden"
      >
        <div className="fx-bg fx-rings" aria-hidden="true" />
        <div className={`relative ${WRAP} ${PAD}`}>
          <CenterHead
            className="mb-10"
            title={
              <Title2 text={tr("Spotted before it trended")} muted={tr("Graded in public.")} />
            }
          >
            {tr(
              "Every tracked repo gets an Early Signal from 0 to 100, with a direction and a confidence. When one reaches {CALL_THRESHOLD} with a confidence of {CALL_MIN_CONFIDENCE} or more, Omnivarus logs a dated call in public, then shows what happened 7 and 30 days later, hits and misses alike.",
              { CALL_THRESHOLD, CALL_MIN_CONFIDENCE },
            )}
          </CenterHead>
          <div className="flex flex-col gap-16 sm:gap-20">
            <div className="min-w-0">
              <ol className="card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                {PARTS.map((p, i) => (
                  <li key={p.key} className="fx-spot p-4 shadow-[-1px_-1px_0_0_var(--border)]">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="font-sans text-sm font-bold uppercase">{p.label}</span>
                      <span className="num-display text-lg text-signal">{p.weight}</span>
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
                {tr("See the track record")}{" "}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Next up on the Call board, then Called it: its own section, heading and spacing */}
      <section id="ch-next" data-reveal="rise" className={`scroll-mt-(--header-h) ${WRAP} ${PAD}`}>
        <CenterHead
          className="mb-10"
          title={
            <>
              <SectionLabel>{tr("Top 5 right now")}</SectionLabel>
              <Title2
                className={`${H2} mt-3`}
                text={tr("Next up on the Call board")}
                muted={tr("Closest to a Call.")}
              />
            </>
          }
        >
          {tr(
            "The first five rows of the Call board: repos past their 7-day warm-up, ranked by Early Signal score. Each shows what it still needs for a Call. Repos called in the last 30 days sit in Called it below.",
          )}
        </CenterHead>
        <div className="mx-auto w-full min-w-0 max-w-4xl">
          <div className="card">
            {earlyTop.length === 0 ? (
              <StateBox kind="warming" className="border-0">
                {tr("First sweep in progress — contacts appear within a minute.")}
              </StateBox>
            ) : (
              earlyTop.map((repo, i) => <EarlyTopRow key={repo.id} repo={repo} rank={i + 1} />)
            )}
          </div>
          <Link
            to="/calls/board"
            className="label-mono mx-auto mt-4 flex min-h-11 w-fit items-center gap-2 text-signal hover:text-foreground"
          >
            {tr("See the repos closest to a call")} <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <LandingCalledIt record={record} warmupOver={warmupOver} firstCall={firstCall} />
      </section>

      {/* Sectors */}
      <section {...chapter("sectors", "heat")} className="scroll-mt-(--header-h)">
        <div className={`${WRAP} ${PAD}`}>
          <CenterHead
            title={
              <Title2
                text={tr("Where it's moving")}
                muted={tr("The typical repo, not the loudest.")}
              />
            }
          >
            {tr(
              "Sectors ranked by their median momentum, the typical repo rather than the loudest one, so a single breakout can't carry a whole sector. Each tile names its loudest repo and opens the sector's own page. Flagged repos are left out.",
            )}
          </CenterHead>
          <p className="label-mono mt-4 text-center text-muted-foreground">
            {num(overview.repos)} {tr("repos tracked")}
          </p>
          <LazyInView
            fallback={<SectorHeatGrid heat={[]} fallback={countSectors} showAll={false} />}
          >
            <SectorHeatBoard fallback={countSectors} showAll={false} />
          </LazyInView>
          <Link to="/sectors" className="btn-line mx-auto mt-8 flex w-fit gap-2">
            {tr("All {sectorCount} sectors", { sectorCount: SECTOR_COUNT })}{" "}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Dossier */}
      <section
        {...chapter("dossier", "unfold")}
        className={`scroll-mt-(--header-h) ${WRAP} ${PAD}`}
      >
        <CenterHead
          className="mb-10"
          title={
            <Title2 text={tr("Past the star count")} muted={tr("And what should move with it.")} />
          }
        >
          {tr(
            "Stars are easy to count and easy to misread. A dossier puts them next to the things that should move with them.",
          )}
        </CenterHead>
        <div className="mx-auto flex max-w-5xl flex-col gap-10">
          <div className="min-w-0">
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-8">
              {DOSSIER.map((line) => (
                <li key={line} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm">
                  <Check className="mt-0.5 size-4 text-signal" aria-hidden="true" />
                  <span>{tr(line)}</span>
                </li>
              ))}
            </ul>
            {dossierLink ? (
              <Link
                to="/repo/$owner/$name"
                params={{ owner: dossierLink.owner, name: dossierLink.name }}
                className="btn-line btn-lg mx-auto mt-8 flex w-fit"
              >
                {tr("Open a live dossier")} <ArrowRight className="size-4" />
              </Link>
            ) : null}
          </div>
        </div>
        <div className="mx-auto max-w-5xl">
          <SafeChecklist repo={safeRepo} />
        </div>
      </section>

      {/* Scanner */}
      <section
        {...chapter("qday", "scan")}
        className="relative scroll-mt-(--header-h) overflow-hidden"
      >
        <div className="fx-bg fx-lattice" aria-hidden="true" />
        <span className="fx-scanline" aria-hidden="true" />
        <div className={`fx-scan-body relative ${WRAP} ${PAD}`}>
          <CenterHead
            title={
              <h2 className={H2}>
                {tr("Will your stack survive")} <bdi className="text-hot">{tr("Q-day?")}</bdi>
              </h2>
            }
          >
            {tr(
              "Quantum computers will break RSA and elliptic-curve cryptography. Point the scanner at any public repository and see where it is exposed and what to swap in.",
            )}
          </CenterHead>
          <ol className="card mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {SCAN_CHECKS.map(([title, text], i) => (
              <li key={title} className="fx-spot p-6 shadow-[-1px_-1px_0_0_var(--border)]">
                <p className="font-display text-4xl font-black text-outline">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="display-sm mt-4">{tr(title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{tr(text)}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex justify-center">
            <Link to="/scanner" className="btn-solid btn-lg min-h-14 px-6">
              <ShieldCheck className="size-4" /> {tr("Open the scanner")}
            </Link>
          </div>
          <LazyInView fallback={<div className="mt-16 min-h-[44rem]" aria-hidden="true" />}>
            <QdayTopThree />
          </LazyInView>
        </div>
      </section>

      {/* Open source: the repo, contributors, ways to help */}
      <section
        {...chapter("open", "steps")}
        className="relative scroll-mt-(--header-h) overflow-hidden"
      >
        <div className="fx-bg" aria-hidden="true">
          <div className="fx-nodes absolute inset-0" />
        </div>
        <div className={`relative ${WRAP} ${PAD}`}>
          <CenterHead
            className="mb-10"
            title={
              <h2 className={H2}>
                {tr("Built in the open.")}{" "}
                <span className="text-signal">{tr("Build it with us.")}</span>
              </h2>
            }
          >
            {tr(
              "Omnivarus is one person's project with the code on GitHub. Bug reports, docs fixes, feature ideas and pull requests all make it better.",
            )}
          </CenterHead>
          <LazyInView fallback={<div className="min-h-[34rem]" aria-hidden="true" />}>
            <OpenSource />
          </LazyInView>
        </div>
      </section>

      {/* Formulas + FAQ */}
      <section
        {...chapter("method", "type")}
        className="relative scroll-mt-(--header-h) overflow-hidden"
      >
        <div className="fx-bg fx-blueprint" aria-hidden="true" />
        <div className={`relative ${WRAP} ${PAD}`}>
          <div className="mx-auto flex max-w-5xl flex-col gap-12">
            <div className="min-w-0">
              <h2 className={`${H2_SPLIT} text-center text-balance`}>
                {tr("Formulas, in the open")}
              </h2>
              {/* Folded by default (2 Jan 2027): the Method chapter already shows the Early Signal
                  weights, so the formulas wait behind one button for those who want them. */}
              <Accordion type="single" collapsible className="mt-6">
                <AccordionItem value="formulas" className="border-b-0">
                  <AccordionTrigger className="btn-line mx-auto w-fit flex-none gap-2 px-4 py-2 font-sans text-sm font-medium hover:no-underline">
                    {tr("Show the formulas")}
                  </AccordionTrigger>
                  <AccordionContent className="pb-0">
                    {/* Landing only: a ghost spec sheet. Solid notched edge on the start side, fading out. */}
                    <div className="card-ghost mt-6">
                      <span className="card-tab">{tr("Transparent methodology")}</span>
                      {[
                        {
                          name: "Momentum",
                          formula: "3·min(v_1h, 100) + 1.5·min(v_24h, 100) + 0.5·min(v_7d, 100)",
                          note: msg(
                            "Measured windows only: an ≈ estimate adds 0. Each window adds at most +100%.",
                          ),
                          docs: "momentum",
                        },
                        {
                          name: "Velocity",
                          formula: "(stars_now − stars_snapshot) / stars_snapshot × 100",
                          note: msg(
                            "Compared with the latest snapshot old enough for that window. Until then a ≈ estimate is shown.",
                          ),
                          docs: "velocity",
                        },
                        {
                          name: "Builder ratio",
                          formula: "forks / stars × 100",
                          note: msg("0 when the repo has no stars."),
                          docs: "builder-ratio",
                        },
                        {
                          name: "PQC readiness",
                          formula:
                            "100 − 20·vulnerable families − min(20, 5·classical libraries) + 25·ML-KEM + 25·ML-DSA + min(20, 10·PQC libraries)",
                          note: msg(
                            "Then capped at 50 with no post-quantum evidence, or 79 when that evidence is thin. Full rules in Docs.",
                          ),
                          docs: "post-quantum",
                        },
                      ].map((row, i) => (
                        <div
                          key={row.name}
                          className="spec-row grid gap-x-8 gap-y-2 p-4 md:grid-cols-[11rem_minmax(0,1fr)] md:px-6 md:py-5"
                        >
                          <p className="flex items-baseline gap-3 md:flex-col md:gap-1">
                            <span className="label-mono text-muted-foreground" aria-hidden="true">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            <span className="label-mono text-foreground">{row.name}</span>
                          </p>
                          <div className="min-w-0">
                            <code
                              dir="ltr"
                              className="fx-type block break-words text-start font-mono text-sm"
                              style={stagger(i)}
                            >
                              {row.formula}
                            </code>
                            <p className="mt-2 text-sm text-muted-foreground">{tr(row.note)}</p>
                            <DocsLink to={row.docs} className="mt-2">
                              {tr("Full formula in Docs")}
                            </DocsLink>
                          </div>
                        </div>
                      ))}
                    </div>
                    <Link
                      to="/docs"
                      className="label-mono mt-4 inline-flex min-h-6 items-center gap-2 text-signal hover:text-foreground"
                    >
                      {tr("Full methodology")} <ArrowUpRight className="size-3.5" />
                    </Link>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
            <div className="min-w-0">
              <h2 className={`${H2_SPLIT} text-center text-balance`}>{tr("Honest answers")}</h2>
              <Accordion type="single" collapsible className="mt-4">
                {FAQ.map(([q, a]) => (
                  <AccordionItem key={q} value={q}>
                    <AccordionTrigger className="py-3 text-left font-sans text-sm font-medium">
                      {tr(q)}
                    </AccordionTrigger>
                    <AccordionContent className="text-muted-foreground">
                      <LandingFaqAnswer q={q} />
                      {q === LANDING_FAQ_FAKE.q || q === LANDING_FAQ_ADVICE.q
                        ? null
                        : tr(a, { sectors: SECTOR_COUNT })}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section data-reveal="rise" className="relative overflow-hidden">
        <RadarBackdrop placement="end" />
        <div className={`relative ${WRAP}`}>
          <div className="card card-feature fx-cta-open mb-14 items-center justify-center p-6 text-center sm:mb-24 sm:p-14">
            <h2 className="display-xl max-w-5xl text-balance uppercase max-sm:text-[1.75rem]">
              {tr("Catch it while it's a blip.")}{" "}
              <span className="text-muted-foreground">
                {tr("Measured signals, honest history, no hype.")}
              </span>
            </h2>
            <Link to="/screener" className="btn-solid btn-lg mt-8 gap-2">
              {tr("Explore the radar")} <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
