// Roadmap content and the free, rule-based check every community request goes through.
// Pure and tested: no network, no AI. The server runs the same check before anything is saved.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

export type ItemStatus = "shipped" | "progress" | "planned";

export type RoadmapItem = {
  /** Stable id: used for the page anchor and the vote target `item:<id>`. */
  id: string;
  title: string;
  text: string;
  /** Extra phrases a suggestion may use for the same thing. All words of one phrase must appear. */
  match: string[];
  status?: ItemStatus;
  /** The day it went live (YYYY-MM-DD), only where our own records give one. Never estimated. */
  date?: string;
};

export type Phase = { id: string; name: string; when: string; aim: string; items: RoadmapItem[] };

export const STATUS_LABEL: Record<ItemStatus, string> = {
  shipped: "Shipped",
  progress: msg("In progress"),
  planned: "Planned",
};

export const PHASES: Phase[] = [
  {
    id: "foundation",
    name: "Foundation",
    when: msg("Now to 6 months"),
    aim: msg("Make the signals trustworthy and the site fast."),
    items: [
      {
        id: "malware-guard",
        title: msg("Malware guard"),
        text: msg(
          "Warns about repos that look like malware bait and keeps them out of rankings and calls. It has flagged real repos since 18 Dec 2026, and sends unclear ones to Needs review.",
        ),
        match: ["malware guard", "malware warning", "flag malware", "scam repos", "fake repos"],
        status: "shipped",
        date: "2026-12-18",
      },
      {
        id: "error-tracking",
        title: msg("Error tracking and uptime check"),
        text: msg(
          "Site and server errors reach us through Sentry with no personal data, and omnivarus.dev is checked every five minutes. Shipped 20 Dec 2026.",
        ),
        match: ["error tracking", "crash reports", "uptime check", "site down alert", "sentry"],
        status: "shipped",
        date: "2026-12-20",
      },
      {
        id: "your-data",
        title: msg("Download your data"),
        text: msg(
          "One button on Profile gives you a JSON copy of everything we store for your account, so you can see what we hold. Shipped 21 Dec 2026. Deleting an account is still done by writing to us.",
        ),
        match: ["download my data", "my data", "data request", "popia", "gdpr", "export account"],
        status: "shipped",
        date: "2026-12-21",
      },
      {
        id: "rate-limit-watch",
        title: msg("GitHub rate-limit watch"),
        text: msg(
          "The hourly job checks how much of GitHub's allowance is left and warns us before readings stall. Admins see it on Site controls. Shipped 21 Dec 2026.",
        ),
        match: ["rate limit", "github limit", "api limit", "readings stalled", "rate-limit watch"],
        status: "shipped",
        date: "2026-12-21",
      },
      {
        id: "discord-alerts",
        title: msg("Discord alerts"),
        text: msg(
          "New Calls and their 7-day and 30-day grades post to #call-alerts in the Omnivarus Discord, and new Breakouts to #breakouts-alerts. Built 20 Dec 2026, split into two channels 30 Dec 2026. Alerts for your own watchlist show inside the site.",
        ),
        match: [
          "discord alerts",
          "call alerts",
          "breakout alerts",
          "discord channel alerts",
          "alerts",
        ],
        status: "shipped",
        date: "2026-12-20",
      },
      {
        id: "watchlist-alerts",
        title: msg("Watchlist alerts in the site"),
        text: msg(
          "A number on the Watchlist link when a repo you watch changes signal label, such as reaching Breakout or getting flagged. Worked out on your device. Shipped 20 Dec 2026; email alerts come later.",
        ),
        match: ["watchlist alerts", "repo alerts", "notify me", "notifications", "alert badge"],
        status: "shipped",
        date: "2026-12-20",
      },
      {
        id: "home-hit-rate",
        title: msg("Hit rate on the home page"),
        text: msg("The Called it hit rate at 7 and 30 days, with the number of checked calls."),
        match: ["hit rate", "track record home", "accuracy home page"],
        status: "shipped",
      },
      {
        id: "disclosure-rule",
        title: msg("Security disclosure rule"),
        text: msg(
          "Public pages show grades and counts only, never file paths, exploit details or secrets.",
        ),
        match: ["disclosure rule", "disclosure policy", "responsible disclosure"],
        status: "shipped",
      },
      {
        id: "screener-dossiers",
        title: msg("Screener, dossiers and Compare"),
        text: msg(
          "Filter every tracked repo, open a dossier with its signals, star chart and evidence, and compare up to four side by side.",
        ),
        match: ["screener filters", "repo dossier", "compare repos", "side by side", "star chart"],
        status: "shipped",
      },
      {
        id: "builders-graph",
        title: msg("Builders and the Builder graph"),
        text: msg(
          "Every tracked builder ranked by momentum, with profiles, follows and a graph of repos that share builders.",
        ),
        match: [
          "builder ranking",
          "builder profile",
          "builder graph",
          "follow builder",
          "contributor graph",
        ],
        status: "shipped",
      },
      {
        id: "qday-tools",
        title: msg("Q-Day clock, scanner and leaderboard"),
        text: msg(
          "Plain-words dates for the move to post-quantum crypto, a first-pass scanner, and a readiness leaderboard of 63 widely used libraries.",
        ),
        match: [
          "q-day clock",
          "qday clock",
          "quantum scanner",
          "readiness leaderboard",
          "post-quantum score",
        ],
        status: "shipped",
      },
      {
        id: "evidence-panels",
        title: msg("Security evidence panels"),
        text: msg(
          "Dossier panels for supply chain (OpenSSF Scorecard), dependency safety (OSV advisories, malicious packages, install scripts, lookalike names), containers and infrastructure (Dockerfiles, Compose, Kubernetes, Terraform), C and C++ memory safety (sanitizers, fuzzing, static analysis, hardening flags, unchecked calls), mobile app safety (cleartext, debug, backup, exported components, release signing, target API), AI and agent security, identity and passkeys, CI/CD and build integrity, and secrets hygiene. They show what public sources mention, never a verdict.",
        ),
        match: [
          "supply chain",
          "scorecard",
          "agent security",
          "passkeys",
          "ci cd",
          "build integrity",
          "secrets hygiene",
          "dependency safety",
          "terraform",
          "dockerfile",
          "osv",
          "typosquat",
          "install scripts",
          "memory safety",
          "sanitizers",
          "fuzzing",
        ],
        status: "shipped",
      },
      {
        id: "watchlist-tools",
        title: msg("Watchlist and compare tray"),
        text: "Save repos and builders, see what changed since your last visit, and export or import your list.",
        match: ["watchlist", "bookmark", "save repos", "export watchlist", "import watchlist"],
        status: "shipped",
      },
      {
        id: "community-rooms",
        title: msg("Community rooms and signals"),
        text: msg(
          "A discussion room per sector, public watch and vote totals, and posting rules that stop impersonation and spam.",
        ),
        match: ["community rooms", "discussion", "chat room", "watch counts", "community votes"],
        status: "shipped",
      },
      {
        id: "adult-filter",
        title: msg("Adult-content filter"),
        text: msg(
          "Adult and age-gated repos are hidden by default, with a toggle for people who want to see them.",
        ),
        match: ["adult filter", "nsfw", "adult content", "hide adult"],
        status: "shipped",
      },
      {
        id: "live-pages",
        title: msg("Live updates and an installable app"),
        text: msg(
          "Counts refresh while you watch, the site installs as an app, and RSS feeds cover the changelog and calls.",
        ),
        match: ["live updates", "real time", "realtime", "websocket", "install app", "pwa", "rss"],
        status: "shipped",
      },
      {
        id: "open-source-kit",
        title: msg("Open source and contributor kit"),
        text: msg(
          "The code is public, with a contributor guide, a CLA and a Build with us chapter on the home page.",
        ),
        match: ["open source", "contribute", "contributing", "contributor guide", "cla"],
        status: "shipped",
      },
      {
        id: "clearer-pages",
        title: msg("Clearer pages"),
        text: msg(
          "One outline on every page, folding sections, pages instead of endless lists, and bigger tap targets on phones.",
        ),
        match: ["page layout", "folding sections", "pagination", "tap targets", "mobile layout"],
        status: "shipped",
      },
      {
        id: "hourly-readings",
        title: msg("Verified hourly readings"),
        text: msg(
          "Star and fork readings taken every hour without visitors. Confirmed running on its own every hour, through the night.",
        ),
        match: ["hourly readings", "hourly updates", "automatic readings", "scheduled readings"],
        status: "shipped",
      },
      {
        id: "speed-pass",
        title: msg("Speed pass"),
        text: msg(
          "Faster first load and lighter pages, measured before and after. On 19 Dec 2026 Google PageSpeed Insights scored the home page 100 for performance on phone and desktop, up from 53 to 55 on phones. Later lab runs vary (46 to 67 on 30 Dec 2026), so the speed work goes on.",
        ),
        match: ["faster loading", "page speed", "performance", "slow site", "load time"],
        status: "shipped",
        date: "2026-12-19",
      },
      {
        id: "share-images",
        title: msg("Share images"),
        text: msg(
          "A link preview picture for every dossier and the Called it page, drawn from stored readings, plus Compare's download image.",
        ),
        match: [
          "share image",
          "share card",
          "social image",
          "preview image",
          "og image",
          "link preview",
        ],
        status: "shipped",
      },
      {
        id: "legal-details",
        title: msg("Legal details"),
        text: msg(
          "Terms, Privacy, Cookies and Disclaimer are live, naming the operator (MA AMOD) and South African law.",
        ),
        match: ["legal pages", "terms privacy", "governing law", "imprint"],
        status: "shipped",
      },
    ],
  },
  {
    id: "trust",
    name: "Trust",
    when: "6 to 18 months",
    aim: msg("Let others build on Omnivarus and check its work."),
    items: [
      {
        id: "public-api",
        title: msg("Free public API"),
        text: msg("Read signals, scores and calls from your own tools."),
        match: ["public api", "rest api", "api access", "json api", "developer api"],
        status: "shipped",
      },
      {
        id: "badges-widgets",
        title: msg("Badges and widgets"),
        text: msg("More README badges and small embeds for sites and docs."),
        match: ["badge", "badges", "widget", "widgets", "embed"],
        status: "shipped",
      },
      {
        id: "report-cards",
        title: msg("Monthly report cards"),
        text: msg("A monthly public summary of calls, hits and misses."),
        match: ["report card", "monthly report", "monthly summary", "monthly recap"],
        status: "planned",
      },
      {
        id: "github-sign-in",
        title: msg("GitHub sign-in"),
        text: msg("Sign in with your GitHub account as well as Google."),
        match: [
          "github sign in",
          "github sign-in",
          "github login",
          "sign in with github",
          "login with github",
        ],
        status: "shipped",
      },
      {
        id: "owner-verification",
        title: msg("Owner verification"),
        text: msg("Repo owners prove ownership with GitHub sign-in and see their full findings."),
        match: ["owner verification", "verify owner", "verified owner", "claim repo"],
        status: "planned",
      },
      {
        id: "translations",
        title: msg("Translations"),
        text: msg(
          "In progress, not finished yet. A language menu in the header will switch the site into 12 languages. The first wave (header, home page, Screener, dossiers, Builders, Compare, Called it, Q-Day and the scanner) is mostly translated; text not yet translated shows in English. Docs, the FAQ and the legal pages come after.",
        ),
        match: [
          "translation",
          "translations",
          "translate",
          "other languages",
          "localization",
          "localisation",
        ],
        status: "progress",
      },
    ],
  },
  {
    id: "teams",
    name: "Teams",
    when: msg("18 months to 3 years"),
    aim: msg("Useful to a whole engineering team, not only one person."),
    items: [
      {
        id: "team-tools",
        title: msg("Team tools"),
        text: msg("Shared watchlists, notes and reviews for a team."),
        match: [
          "team tools",
          "team watchlist",
          "shared watchlist",
          "team workspace",
          "organisation account",
          "organization account",
        ],
        status: "planned",
      },
      {
        id: "github-app",
        title: msg("GitHub App"),
        text: msg("Install Omnivarus on your organisation to check the repos you depend on."),
        match: ["github app", "github integration", "github action"],
        status: "planned",
      },
      {
        id: "chat-alerts",
        title: msg("Slack and Discord alerts"),
        text: msg(
          "A message in your own Slack or Discord when a repo on your watchlist breaks out or gets flagged.",
        ),
        match: ["slack", "chat alerts", "slack alerts", "discord bot", "watchlist chat alerts"],
        status: "planned",
      },
    ],
  },
  {
    id: "reference",
    name: "Reference",
    when: "3 to 6 years",
    aim: msg("The place people cite for open-source momentum and Q-Day readiness."),
    items: [
      {
        id: "qday-tracker",
        title: msg("Q-Day migration tracker"),
        text: msg("Follow how the ecosystem moves to post-quantum cryptography over time."),
        match: [
          "migration tracker",
          "q-day tracker",
          "qday tracker",
          "post-quantum migration",
          "pqc migration",
          "quantum migration",
        ],
        status: "planned",
      },
      {
        id: "research-reports",
        title: msg("Research reports"),
        text: msg("Long-form studies built on Omnivarus's history."),
        match: ["research report", "research reports", "whitepaper", "annual report", "study"],
        status: "planned",
      },
      {
        id: "security-feeds",
        title: msg("Security feeds"),
        text: msg("Machine-readable feeds of flags and readiness grades."),
        match: ["security feed", "security feeds", "rss feed", "flag feed", "threat feed"],
        status: "planned",
      },
    ],
  },
  {
    id: "institution",
    name: "Institution",
    when: "6 to 10 years",
    aim: msg("Outlast its founder."),
    items: [
      {
        id: "data-licensing",
        title: msg("Data licensing"),
        text: msg("License the history to researchers and companies."),
        match: ["data licensing", "license data", "licence data", "buy data", "dataset"],
        status: "planned",
      },
      {
        id: "standards-work",
        title: msg("Standards work"),
        text: msg("Contribute the methods to open standards bodies."),
        match: ["standards work", "standards body", "open standard"],
        status: "planned",
      },
      {
        id: "open-data-foundation",
        title: msg("Open-data foundation"),
        text: msg("A foundation that keeps the data open and independent."),
        match: ["foundation", "open data", "non-profit", "nonprofit"],
        status: "planned",
      },
    ],
  },
];

/** Ideas that need funding and a team. Not promises. */
export const IDEAS: RoadmapItem[] = [
  {
    id: "dependency-health",
    title: msg("Dependency health checks"),
    text: msg("A health reading for everything a project depends on."),
    match: [
      "dependency health",
      "dependency check",
      "dependencies check",
      "outdated dependencies",
      "dependency scan",
    ],
  },
  {
    id: "ci-guard",
    title: msg("CI guard"),
    text: msg("Fail a build when a new dependency is flagged or cooling fast."),
    match: [
      "ci guard",
      "ci check",
      "continuous integration",
      "pipeline check",
      "build check",
      "pull request check",
    ],
  },
  {
    id: "approved-list",
    title: msg("Approved open-source list"),
    text: msg("A company's own list of vetted repos, kept up to date."),
    match: ["approved list", "allow list", "allowlist", "vetted list", "approved open source"],
  },
  {
    id: "qday-tracker-idea",
    title: msg("Q-Day migration tracker"),
    text: msg("Track a codebase's own move to post-quantum cryptography."),
    match: ["migration tracker", "track migration", "pqc tracker"],
  },
  {
    id: "alerts-webhooks",
    title: msg("Alerts and webhooks"),
    text: msg("Email, push or webhook when something you watch changes."),
    match: [
      "alerts",
      "alert",
      "webhook",
      "webhooks",
      "notifications",
      "notification",
      "email alerts",
      "notify me",
    ],
  },
  {
    id: "tickets",
    title: msg("Findings to tickets"),
    text: msg("Send findings to Jira, Linear or GitHub Issues."),
    match: ["jira", "linear", "github issues", "ticket", "tickets", "issue tracker"],
  },
  {
    id: "malware-feed",
    title: msg("Malware intelligence feed"),
    text: msg("A feed of flagged repos for security teams."),
    match: ["malware feed", "malware intelligence", "intelligence feed", "threat intelligence"],
  },
  {
    id: "owner-portal",
    title: msg("Verified owner portal"),
    text: msg("A private area for repo owners with their full findings."),
    match: ["owner portal", "owner dashboard", "maintainer dashboard", "maintainer portal"],
  },
  {
    id: "security-reviews",
    title: msg("Security reviews"),
    text: msg("Human-led reviews on top of the automatic first pass."),
    match: ["security review", "security reviews", "security audit", "manual audit", "code audit"],
  },
  {
    id: "scout-pipeline",
    title: msg("Scout pipeline"),
    text: msg("Tools for investors and hiring teams to follow rising builders."),
    match: ["scout", "scouting", "deal flow", "investor tools", "talent pipeline", "recruiting"],
  },
  {
    id: "evaluation-reports",
    title: msg("Evaluation reports"),
    text: msg("A printable report comparing options before you adopt one."),
    match: [
      "evaluation report",
      "evaluation reports",
      "pdf report",
      "export report",
      "due diligence",
    ],
  },
  {
    id: "data-licensing-idea",
    title: msg("Data licensing"),
    text: msg("Bulk access to readings and calls."),
    match: ["bulk data", "data export", "data dump", "csv export"],
  },
  {
    id: "multilingual",
    title: msg("Multilingual UI"),
    text: msg("The whole interface in several languages."),
    match: [
      "multilingual",
      "multi-language",
      "language switcher",
      "spanish",
      "french",
      "german",
      "portuguese",
      "japanese",
      "hindi",
    ],
  },
  {
    id: "newbie-assistant",
    title: msg("Newbie assistant"),
    text: msg("A guide that explains a repo to someone new to open source."),
    match: [
      "newbie",
      "beginner",
      "beginners",
      "assistant",
      "chatbot",
      "explain repo",
      "onboarding guide",
    ],
  },
  {
    id: "public-stats",
    title: msg("Public stats and bug board"),
    text: msg("Open usage numbers and a public list of known bugs."),
    match: [
      "public stats",
      "usage stats",
      "bug board",
      "bug tracker",
      "known bugs",
      "status page",
      "changelog",
    ],
  },
];

export const ALL_ITEMS: (RoadmapItem & { where: "main" | "future" })[] = [
  ...PHASES.flatMap((p) => p.items.map((i) => ({ ...i, where: "main" as const }))),
  ...IDEAS.map((i) => ({ ...i, where: "future" as const })),
];

// ---- Request rules ----
export const MAX_PER_DAY = 3;
export const MIN_ACCOUNT_DAYS = 7;
export const MIN_TITLE = 8;
export const MAX_TITLE = 120;
export const MAX_BODY = 1000;
/** Share of meaningful words two titles must have in common to count as the same request. */
export const DUPLICATE_SIMILARITY = 0.6;
/** Share of meaningful words a suggestion must share with a roadmap item's title. */
export const PLANNED_SIMILARITY = 0.6;

/** House rules. A request that matches one is blocked with its reason. */
export const HOUSE_RULES: { id: string; reason: string; test: RegExp[] }[] = [
  {
    id: "paid-placement",
    reason: msg("Rankings and calls can't be bought, sponsored or paid for."),
    test: [
      /\b(pay|paid|paying|sponsor\w*|buy|bought|purchase\w*|bid|promot\w*)\b.{0,50}\b(rank\w*|placement|call(s|ed)?|spot|slot|listing|featured?|top|boost\w*|score)\b/,
      /\b(rank\w*|placement|called it|spot|slot|listing|featured?|boost\w*)\b.{0,30}\b(for (a )?(fee|money|payment)|paid|sponsor\w*)\b/,
    ],
  },
  {
    id: "malware-flags",
    reason: msg("Malware flags can't be removed, hidden or switched off on request."),
    test: [
      /\b(remove|hide|hiding|disable|delete|suppress|bypass|whitelist|turn off|switch off|opt out|get rid)\b.{0,50}\b(malware|flag(s|ged)?|warning(s)?|guard)\b/,
    ],
  },
  {
    id: "security-details",
    reason: msg("Omnivarus never exposes exploit details, file paths of findings or secrets."),
    test: [
      /\b(show|expose|publish|reveal|list|display|leak|share|dump)\w*\b.{0,60}\b(exploit\w*|file paths?|secrets?|api keys?|tokens?|passwords?|credentials?|private keys?|advisory text|proof of concept|vulnerable (files?|lines?|code))\b/,
    ],
  },
  {
    id: "targeting",
    reason: msg("Omnivarus doesn't target, rank or filter by country or by group of people."),
    test: [
      /\b(block|ban|exclude|flag|hide|filter|target|penali[sz]e|downrank|remove|rank|sort|mark|label)\w*\b.{0,50}\b(countr(y|ies)|nation\w*|chinese|china|russia\w*|india\w*|iran\w*|korea\w*|israel\w*|pakistan\w*|muslims?|jew(s|ish)?|christians?|religio\w*|race|racial|ethnic\w*|gender|women|female|gay|lgbt\w*|immigrants?|foreign\w*)\b/,
      /\bby (country|nationality|religion|race|ethnicity|gender)\b/,
    ],
  },
];

const STOP = new Set(
  msg(
    "a an the and or of for to in on at by with from into is are be it its this that these those i we you our your my me us can could should would will please add adds adding make makes want wants need needs like have has more new feature features support option ability able allow let lets firstblip omnivarus repo repos repository repositories page pages site app",
  ).split(" "),
);

const URL_RE =
  /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|net|org|io|xyz|ru|cn|info|biz|co|app|dev|link|top)\b\S*/gi;

export const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const stem = (w: string) =>
  w.length > 4 && w.endsWith("ies")
    ? `${w.slice(0, -3)}y`
    : w.length > 3 && w.endsWith("s") && !w.endsWith("ss")
      ? w.slice(0, -1)
      : w;

/** Meaningful words of a text: lowercase, no filler words, plurals folded. */
export function words(s: string): string[] {
  return normalise(s)
    .replace(/-/g, " ")
    .split(" ")
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

/** 0–1: shared meaningful words over all meaningful words of both texts. */
export function similarity(a: string, b: string): number {
  const x = new Set(words(a));
  const y = new Set(words(b));
  if (x.size === 0 || y.size === 0) return 0;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return shared / (x.size + y.size - shared);
}

/** The roadmap item a suggestion already describes, if any. */
export function matchRoadmap(
  title: string,
  body = "",
): (RoadmapItem & { where: "main" | "future" }) | null {
  const titleWords = new Set(words(title));
  const allWords = new Set([...titleWords, ...words(body)]);
  let best: { item: (typeof ALL_ITEMS)[number]; score: number } | null = null;
  for (const item of ALL_ITEMS) {
    let score = similarity(title, item.title);
    if (score < PLANNED_SIMILARITY) score = 0;
    for (const phrase of [item.title, ...item.match]) {
      const need = words(phrase);
      if (need.length === 0) continue;
      // A phrase in the title counts fully; one found only in the details needs two or more words.
      if (need.every((w) => titleWords.has(w))) score = Math.max(score, 0.7 + need.length / 10);
      else if (need.length >= 2 && need.every((w) => allWords.has(w)))
        score = Math.max(score, 0.6 + need.length / 20);
    }
    if (score > 0 && (!best || score > best.score)) best = { item, score };
  }
  return best ? best.item : null;
}

export type ExistingRequest = { id: string; title: string };

/** Statuses the public Roadmap shows. */
export const PUBLIC_REQUEST_STATUSES = ["approved", "planned", "shipped"];

/**
 * The requests a sender's suggestion may be matched against: public ones and their own.
 * Someone else's request that is still waiting for review is private, so it must never be
 * matched, named or linked.
 */
export function matchableRequests<T extends { status: string; user_id: string }>(
  rows: T[],
  userId: string,
): T[] {
  return rows.filter((r) => PUBLIC_REQUEST_STATUSES.includes(r.status) || r.user_id === userId);
}

export type Verdict =
  | { kind: "blocked"; rule: string; reason: string }
  | { kind: "planned"; itemId: string; itemTitle: string; where: "main" | "future"; reason: string }
  | { kind: "duplicate"; requestId: string; requestTitle: string; reason: string }
  | { kind: "ok"; reason: string };

/**
 * Checks one suggestion. Order: empty or spam, house rules, daily limit and repeats,
 * already on a roadmap, duplicate of an existing request, then it passes.
 * `recentTitles` are the titles this user sent in the last day; `sentToday` counts the ones that were saved.
 */
export function checkRequest(
  title: string,
  body: string,
  existing: ExistingRequest[],
  history: { recentTitles: string[]; sentToday: number } = { recentTitles: [], sentToday: 0 },
): Verdict {
  const text = `${title} ${body}`;
  const lower = text.toLowerCase();
  const links = lower.match(URL_RE)?.length ?? 0;
  const withoutLinks = `${title.replace(URL_RE, " ")} ${body.replace(URL_RE, " ")}`;
  const meaningful = words(withoutLinks);
  const titleNoLinks = title.replace(URL_RE, " ").trim();

  if (titleNoLinks.length < MIN_TITLE || words(titleNoLinks).length < 2) {
    return links > 0 && meaningful.length < 3
      ? {
          kind: "blocked",
          rule: "links-only",
          reason: msg("A suggestion needs words, not only links."),
        }
      : {
          kind: "blocked",
          rule: "too-short",
          reason: msg("Too short. Say what you'd like in a few words."),
        };
  }
  if (title.length > MAX_TITLE || body.length > MAX_BODY)
    return {
      kind: "blocked",
      rule: "too-long",
      reason: msg("Too long. Keep the title under 120 characters and the details under 1,000."),
    };
  if (links > 0 && meaningful.length < 3)
    return {
      kind: "blocked",
      rule: "links-only",
      reason: msg("A suggestion needs words, not only links."),
    };
  if (links > 2)
    return {
      kind: "blocked",
      rule: "spam",
      reason: msg("Too many links. Suggestions with more than two links are treated as spam."),
    };
  if (/(.)\1{7,}/.test(lower) || new Set(meaningful).size * 3 < meaningful.length)
    return {
      kind: "blocked",
      rule: "spam",
      reason: msg("This looks like repeated text rather than a suggestion."),
    };

  const flat = normalise(text);
  for (const rule of HOUSE_RULES) {
    if (rule.test.some((re) => re.test(flat)))
      return { kind: "blocked", rule: rule.id, reason: rule.reason };
  }

  const mine = normalise(title);
  if (history.recentTitles.some((t) => normalise(t) === mine))
    return { kind: "blocked", rule: "repeated", reason: msg("You already sent this one today.") };
  if (history.sentToday >= MAX_PER_DAY)
    return {
      kind: "blocked",
      rule: "daily-limit",
      reason: interpolate(msg("You can send {maxPerDay} suggestions a day. Try again tomorrow."), {
        maxPerDay: MAX_PER_DAY,
      }),
    };

  const item = matchRoadmap(title, body);
  if (item) {
    return {
      kind: "planned",
      itemId: item.id,
      itemTitle: item.title,
      where: item.where,
      reason: interpolate(msg('Matches "{title}" on the {future} roadmap.'), {
        title: item.title,
        future: item.where === "main" ? "main" : "future",
      }),
    };
  }

  let dup: { r: ExistingRequest; score: number } | null = null;
  for (const r of existing) {
    const score = normalise(r.title) === mine ? 1 : similarity(title, r.title);
    if (score >= DUPLICATE_SIMILARITY && (!dup || score > dup.score)) dup = { r, score };
  }
  if (dup)
    return {
      kind: "duplicate",
      requestId: dup.r.id,
      requestTitle: dup.r.title,
      reason: interpolate(msg('Same as the existing request "{title}".'), { title: dup.r.title }),
    };

  return { kind: "ok", reason: msg("Passed every automatic check.") };
}

/** After a pass: public at once only for accounts old enough with no rejected posts. */
export function autoApprove(
  accountAgeDays: number,
  rejectedPosts: number,
): { approve: boolean; reason: string } {
  if (accountAgeDays < MIN_ACCOUNT_DAYS)
    return {
      approve: false,
      reason: interpolate(
        msg("Account is under {minAccountDays} days old; sent to the admin queue."),
        { minAccountDays: MIN_ACCOUNT_DAYS },
      ),
    };
  if (rejectedPosts > 0)
    return { approve: false, reason: msg("Account has a rejected post; sent to the admin queue.") };
  return {
    approve: true,
    reason: interpolate(
      msg("Passed every check; account is {minAccountDays}+ days old with no rejected posts."),
      { minAccountDays: MIN_ACCOUNT_DAYS },
    ),
  };
}
