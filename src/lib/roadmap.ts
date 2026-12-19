// Roadmap content and the free, rule-based check every community request goes through.
// Pure and tested: no network, no AI. The server runs the same check before anything is saved.

export type ItemStatus = "shipped" | "progress" | "planned";

export type RoadmapItem = {
  /** Stable id: used for the page anchor and the vote target `item:<id>`. */
  id: string;
  title: string;
  text: string;
  /** Extra phrases a suggestion may use for the same thing. All words of one phrase must appear. */
  match: string[];
  status?: ItemStatus;
};

export type Phase = { id: string; name: string; when: string; aim: string; items: RoadmapItem[] };

export const STATUS_LABEL: Record<ItemStatus, string> = {
  shipped: "Shipped",
  progress: "In progress",
  planned: "Planned",
};

export const PHASES: Phase[] = [
  {
    id: "foundation",
    name: "Foundation",
    when: "Now to 6 months",
    aim: "Make the signals trustworthy and the site fast.",
    items: [
      {
        id: "malware-guard",
        title: "Malware guard",
        text: "Warns about repos that look like malware bait and keeps them out of rankings and calls. It has flagged real repos since 18 Dec 2026, and sends unclear ones to Needs review.",
        match: ["malware guard", "malware warning", "flag malware", "scam repos", "fake repos"],
        status: "shipped",
      },
      {
        id: "home-hit-rate",
        title: "Hit rate on the home page",
        text: "The Called it hit rate at 7 and 30 days, with the number of checked calls.",
        match: ["hit rate", "track record home", "accuracy home page"],
        status: "shipped",
      },
      {
        id: "disclosure-rule",
        title: "Security disclosure rule",
        text: "Public pages show grades and counts only, never file paths, exploit details or secrets.",
        match: ["disclosure rule", "disclosure policy", "responsible disclosure"],
        status: "shipped",
      },
      {
        id: "screener-dossiers",
        title: "Screener, dossiers and Compare",
        text: "Filter every tracked repo, open a dossier with its signals, star chart and evidence, and compare up to four side by side.",
        match: ["screener filters", "repo dossier", "compare repos", "side by side", "star chart"],
        status: "shipped",
      },
      {
        id: "builders-graph",
        title: "Builders and the Builder graph",
        text: "Every tracked builder ranked by momentum, with profiles, follows and a graph of repos that share builders.",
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
        title: "Q-Day clock, scanner and leaderboard",
        text: "Plain-words dates for the move to post-quantum crypto, a first-pass scanner, and a readiness leaderboard of 63 widely used libraries.",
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
        title: "Security evidence panels",
        text: "Dossier panels for supply chain (OpenSSF Scorecard), AI and agent security, identity and passkeys, CI/CD and build integrity, and secrets hygiene. They show what public sources mention, never a verdict.",
        match: [
          "supply chain",
          "scorecard",
          "agent security",
          "passkeys",
          "ci cd",
          "build integrity",
          "secrets hygiene",
        ],
        status: "shipped",
      },
      {
        id: "watchlist-tools",
        title: "Watchlist and compare tray",
        text: "Save repos and builders, see what changed since your last visit, and export or import your list.",
        match: ["watchlist", "bookmark", "save repos", "export watchlist", "import watchlist"],
        status: "shipped",
      },
      {
        id: "community-rooms",
        title: "Community rooms and signals",
        text: "A discussion room per sector, public watch and vote totals, and posting rules that stop impersonation and spam.",
        match: ["community rooms", "discussion", "chat room", "watch counts", "community votes"],
        status: "shipped",
      },
      {
        id: "adult-filter",
        title: "Adult-content filter",
        text: "Adult and age-gated repos are hidden by default, with a toggle for people who want to see them.",
        match: ["adult filter", "nsfw", "adult content", "hide adult"],
        status: "shipped",
      },
      {
        id: "live-pages",
        title: "Live updates and an installable app",
        text: "Counts refresh while you watch, the site installs as an app, and RSS feeds cover the changelog and calls.",
        match: ["live updates", "real time", "realtime", "websocket", "install app", "pwa", "rss"],
        status: "shipped",
      },
      {
        id: "open-source-kit",
        title: "Open source and contributor kit",
        text: "The code is public, with a contributor guide, a CLA and a Build with us chapter on the home page.",
        match: ["open source", "contribute", "contributing", "contributor guide", "cla"],
        status: "shipped",
      },
      {
        id: "clearer-pages",
        title: "Clearer pages",
        text: "One outline on every page, folding sections, pages instead of endless lists, and bigger tap targets on phones.",
        match: ["page layout", "folding sections", "pagination", "tap targets", "mobile layout"],
        status: "shipped",
      },
      {
        id: "hourly-readings",
        title: "Verified hourly readings",
        text: "Star and fork readings taken every hour without visitors. Confirmed running on its own every hour, through the night.",
        match: ["hourly readings", "hourly updates", "automatic readings", "scheduled readings"],
        status: "shipped",
      },
      {
        id: "speed-pass",
        title: "Speed pass",
        text: "Faster first load and lighter pages, measured before and after. Google PageSpeed Insights now scores the home page 100 for performance on both phone and desktop (19 Dec 2026), up from 53 to 55 on phones.",
        match: ["faster loading", "page speed", "performance", "slow site", "load time"],
        status: "shipped",
      },
      {
        id: "share-images",
        title: "Share images",
        text: "A link preview picture for every dossier and the Called it page, drawn from stored readings, plus Compare's download image.",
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
        title: "Legal details",
        text: "Terms, Privacy, Cookies and Disclaimer are live, naming the operator (MA AMOD) and South African law.",
        match: ["legal pages", "terms privacy", "governing law", "imprint"],
        status: "shipped",
      },
    ],
  },
  {
    id: "trust",
    name: "Trust",
    when: "6 to 18 months",
    aim: "Let others build on Omnivarus and check its work.",
    items: [
      {
        id: "public-api",
        title: "Free public API",
        text: "Read signals, scores and calls from your own tools.",
        match: ["public api", "rest api", "api access", "json api", "developer api"],
        status: "planned",
      },
      {
        id: "badges-widgets",
        title: "Badges and widgets",
        text: "More README badges and small embeds for sites and docs.",
        match: ["badge", "badges", "widget", "widgets", "embed"],
        status: "planned",
      },
      {
        id: "report-cards",
        title: "Monthly report cards",
        text: "A monthly public summary of calls, hits and misses.",
        match: ["report card", "monthly report", "monthly summary", "monthly recap"],
        status: "planned",
      },
      {
        id: "github-sign-in",
        title: "GitHub sign-in",
        text: "Sign in with your GitHub account as well as Google. Today sign-in is Google only.",
        match: ["github sign in", "github sign-in", "github login", "sign in with github", "login with github"],
        status: "planned",
      },
      {
        id: "owner-verification",
        title: "Owner verification",
        text: "Repo owners prove ownership with GitHub sign-in and see their full findings.",
        match: [
          "owner verification",
          "verify owner",
          "verified owner",
          "claim repo",
        ],
        status: "planned",
      },
      {
        id: "translations",
        title: "Translations",
        text: "Omnivarus in more languages. Dossier descriptions can already be translated; the rest of the site is English only.",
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
    when: "18 months to 3 years",
    aim: "Useful to a whole engineering team, not only one person.",
    items: [
      {
        id: "team-tools",
        title: "Team tools",
        text: "Shared watchlists, notes and reviews for a team.",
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
        title: "GitHub App",
        text: "Install Omnivarus on your organisation to check the repos you depend on.",
        match: ["github app", "github integration", "github action"],
        status: "planned",
      },
      {
        id: "chat-alerts",
        title: "Slack and Discord alerts",
        text: "A message when a watched repo breaks out or gets flagged.",
        match: ["slack", "discord", "chat alerts", "slack alerts", "discord bot"],
        status: "planned",
      },
    ],
  },
  {
    id: "reference",
    name: "Reference",
    when: "3 to 6 years",
    aim: "The place people cite for open-source momentum and Q-Day readiness.",
    items: [
      {
        id: "qday-tracker",
        title: "Q-Day migration tracker",
        text: "Follow how the ecosystem moves to post-quantum cryptography over time.",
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
        title: "Research reports",
        text: "Long-form studies built on Omnivarus's history.",
        match: ["research report", "research reports", "whitepaper", "annual report", "study"],
        status: "planned",
      },
      {
        id: "security-feeds",
        title: "Security feeds",
        text: "Machine-readable feeds of flags and readiness grades.",
        match: ["security feed", "security feeds", "rss feed", "flag feed", "threat feed"],
        status: "planned",
      },
    ],
  },
  {
    id: "institution",
    name: "Institution",
    when: "6 to 10 years",
    aim: "Outlast its founder.",
    items: [
      {
        id: "data-licensing",
        title: "Data licensing",
        text: "License the history to researchers and companies.",
        match: ["data licensing", "license data", "licence data", "buy data", "dataset"],
        status: "planned",
      },
      {
        id: "standards-work",
        title: "Standards work",
        text: "Contribute the methods to open standards bodies.",
        match: ["standards work", "standards body", "open standard"],
        status: "planned",
      },
      {
        id: "open-data-foundation",
        title: "Open-data foundation",
        text: "A foundation that keeps the data open and independent.",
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
    title: "Dependency health checks",
    text: "A health reading for everything a project depends on.",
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
    title: "CI guard",
    text: "Fail a build when a new dependency is flagged or cooling fast.",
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
    title: "Approved open-source list",
    text: "A company's own list of vetted repos, kept up to date.",
    match: ["approved list", "allow list", "allowlist", "vetted list", "approved open source"],
  },
  {
    id: "qday-tracker-idea",
    title: "Q-Day migration tracker",
    text: "Track a codebase's own move to post-quantum cryptography.",
    match: ["migration tracker", "track migration", "pqc tracker"],
  },
  {
    id: "alerts-webhooks",
    title: "Alerts and webhooks",
    text: "Email, push or webhook when something you watch changes.",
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
    title: "Findings to tickets",
    text: "Send findings to Jira, Linear or GitHub Issues.",
    match: ["jira", "linear", "github issues", "ticket", "tickets", "issue tracker"],
  },
  {
    id: "malware-feed",
    title: "Malware intelligence feed",
    text: "A feed of flagged repos for security teams.",
    match: ["malware feed", "malware intelligence", "intelligence feed", "threat intelligence"],
  },
  {
    id: "owner-portal",
    title: "Verified owner portal",
    text: "A private area for repo owners with their full findings.",
    match: ["owner portal", "owner dashboard", "maintainer dashboard", "maintainer portal"],
  },
  {
    id: "security-reviews",
    title: "Security reviews",
    text: "Human-led reviews on top of the automatic first pass.",
    match: ["security review", "security reviews", "security audit", "manual audit", "code audit"],
  },
  {
    id: "scout-pipeline",
    title: "Scout pipeline",
    text: "Tools for investors and hiring teams to follow rising builders.",
    match: ["scout", "scouting", "deal flow", "investor tools", "talent pipeline", "recruiting"],
  },
  {
    id: "evaluation-reports",
    title: "Evaluation reports",
    text: "A printable report comparing options before you adopt one.",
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
    title: "Data licensing",
    text: "Bulk access to readings and calls.",
    match: ["bulk data", "data export", "data dump", "csv export"],
  },
  {
    id: "multilingual",
    title: "Multilingual UI",
    text: "The whole interface in several languages.",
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
    title: "Newbie assistant",
    text: "A guide that explains a repo to someone new to open source.",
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
    title: "Public stats and bug board",
    text: "Open usage numbers and a public list of known bugs.",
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
    reason: "Rankings and calls can't be bought, sponsored or paid for.",
    test: [
      /\b(pay|paid|paying|sponsor\w*|buy|bought|purchase\w*|bid|promot\w*)\b.{0,50}\b(rank\w*|placement|call(s|ed)?|spot|slot|listing|featured?|top|boost\w*|score)\b/,
      /\b(rank\w*|placement|called it|spot|slot|listing|featured?|boost\w*)\b.{0,30}\b(for (a )?(fee|money|payment)|paid|sponsor\w*)\b/,
    ],
  },
  {
    id: "malware-flags",
    reason: "Malware flags can't be removed, hidden or switched off on request.",
    test: [
      /\b(remove|hide|hiding|disable|delete|suppress|bypass|whitelist|turn off|switch off|opt out|get rid)\b.{0,50}\b(malware|flag(s|ged)?|warning(s)?|guard)\b/,
    ],
  },
  {
    id: "security-details",
    reason: "Omnivarus never exposes exploit details, file paths of findings or secrets.",
    test: [
      /\b(show|expose|publish|reveal|list|display|leak|share|dump)\w*\b.{0,60}\b(exploit\w*|file paths?|secrets?|api keys?|tokens?|passwords?|credentials?|private keys?|advisory text|proof of concept|vulnerable (files?|lines?|code))\b/,
    ],
  },
  {
    id: "targeting",
    reason: "Omnivarus doesn't target, rank or filter by country or by group of people.",
    test: [
      /\b(block|ban|exclude|flag|hide|filter|target|penali[sz]e|downrank|remove|rank|sort|mark|label)\w*\b.{0,50}\b(countr(y|ies)|nation\w*|chinese|china|russia\w*|india\w*|iran\w*|korea\w*|israel\w*|pakistan\w*|muslims?|jew(s|ish)?|christians?|religio\w*|race|racial|ethnic\w*|gender|women|female|gay|lgbt\w*|immigrants?|foreign\w*)\b/,
      /\bby (country|nationality|religion|race|ethnicity|gender)\b/,
    ],
  },
];

const STOP = new Set(
  "a an the and or of for to in on at by with from into is are be it its this that these those i we you our your my me us can could should would will please add adds adding make makes want wants need needs like have has more new feature features support option ability able allow let lets firstblip omnivarus repo repos repository repositories page pages site app".split(
    " ",
  ),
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
      ? { kind: "blocked", rule: "links-only", reason: "A suggestion needs words, not only links." }
      : {
          kind: "blocked",
          rule: "too-short",
          reason: "Too short. Say what you'd like in a few words.",
        };
  }
  if (title.length > MAX_TITLE || body.length > MAX_BODY)
    return {
      kind: "blocked",
      rule: "too-long",
      reason: "Too long. Keep the title under 120 characters and the details under 1,000.",
    };
  if (links > 0 && meaningful.length < 3)
    return {
      kind: "blocked",
      rule: "links-only",
      reason: "A suggestion needs words, not only links.",
    };
  if (links > 2)
    return {
      kind: "blocked",
      rule: "spam",
      reason: "Too many links. Suggestions with more than two links are treated as spam.",
    };
  if (/(.)\1{7,}/.test(lower) || new Set(meaningful).size * 3 < meaningful.length)
    return {
      kind: "blocked",
      rule: "spam",
      reason: "This looks like repeated text rather than a suggestion.",
    };

  const flat = normalise(text);
  for (const rule of HOUSE_RULES) {
    if (rule.test.some((re) => re.test(flat)))
      return { kind: "blocked", rule: rule.id, reason: rule.reason };
  }

  const mine = normalise(title);
  if (history.recentTitles.some((t) => normalise(t) === mine))
    return { kind: "blocked", rule: "repeated", reason: "You already sent this one today." };
  if (history.sentToday >= MAX_PER_DAY)
    return {
      kind: "blocked",
      rule: "daily-limit",
      reason: `You can send ${MAX_PER_DAY} suggestions a day. Try again tomorrow.`,
    };

  const item = matchRoadmap(title, body);
  if (item) {
    return {
      kind: "planned",
      itemId: item.id,
      itemTitle: item.title,
      where: item.where,
      reason: `Matches "${item.title}" on the ${item.where === "main" ? "main" : "future"} roadmap.`,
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
      reason: `Same as the existing request "${dup.r.title}".`,
    };

  return { kind: "ok", reason: "Passed every automatic check." };
}

/** After a pass: public at once only for accounts old enough with no rejected posts. */
export function autoApprove(
  accountAgeDays: number,
  rejectedPosts: number,
): { approve: boolean; reason: string } {
  if (accountAgeDays < MIN_ACCOUNT_DAYS)
    return {
      approve: false,
      reason: `Account is under ${MIN_ACCOUNT_DAYS} days old; sent to the admin queue.`,
    };
  if (rejectedPosts > 0)
    return { approve: false, reason: "Account has a rejected post; sent to the admin queue." };
  return {
    approve: true,
    reason: `Passed every check; account is ${MIN_ACCOUNT_DAYS}+ days old with no rejected posts.`,
  };
}
