import { isAdult } from "./adult";
// Builder rules: who counts as rising, what counts as a builder move, a builder's call record,
// and the layout of the builder graph. Pure; the server feeds it stored rows.
import { HIT_30D, HIT_7D, NOTABLE_FOLLOWERS, callOutcome } from "./early";
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

/**
 * A builder is rising when their newest repo gained stars over the last 7 days (rising_builders, 0057)
 * this many times faster than their older repos' median lifetime stars a day.
 */
export const RISING_RATIO = 2;
/** ...and it gained at least this many stars a day this week, so tiny numbers don't qualify. */
export const RISING_MIN_RATE = 3;
/** Rising builders per page. */
export const RISING_PAGE = 12;
/** Builder moves per page. */
export const MOVES_PAGE = 24;
/** ...and they have at least this many older tracked repos to compare against. */
export const RISING_MIN_OLDER = 2;
/** A notable builder "started" a repo when it is at most this many days old. */
export const STARTED_WITHIN_DAYS = 30;
/** A notable builder "joined" a repo when their first commit is at most this many days old. */
export const JOINED_WITHIN_DAYS = 14;

/** At most this many "joined" candidates per repo get the extra history check; the rest are dropped. */
export const JOINED_CHECK_LIMIT = 3;

const DAY = 86_400_000;

/**
 * A "joined" move stands only when GitHub answered the history check with no commit by that
 * builder before the joining window. A failed check (null) or any earlier commit drops it.
 */
export function joinedConfirmed(earlierCommits: unknown[] | null): boolean {
  return Array.isArray(earlierCommits) && earlierCommits.length === 0;
}

/** How many times faster the newest repo is than the builder's history, or null when they don't qualify as rising. */
export function risingRatio(rate: number, median: number, older: number): number | null {
  if (older < RISING_MIN_OLDER || rate < RISING_MIN_RATE) return null;
  const ratio = rate / Math.max(median, 0.1);
  return ratio >= RISING_RATIO ? ratio : null;
}

export type MoveInput = {
  /** GitHub login: AI co-author tags, GitHub's web-commit account and bots never make a move. */
  login: string;
  followers: number | null;
  isOwner: boolean;
  commits: number;
  firstCommitAt: number | null;
  /** True when the commit sample goes back further than the joining window, so "first commit" means something. */
  reachesBack: boolean;
  repoCreatedAt: number;
  now: number;
};

/** A notable builder starting a new repo, or making their first commits to an existing one. */
export function builderMove(i: MoveInput): "started" | "joined" | null {
  if (isToolAccount(i.login)) return null;
  if (i.followers === null || i.followers < NOTABLE_FOLLOWERS) return null;
  const repoAgeDays = (i.now - i.repoCreatedAt) / DAY;
  if (repoAgeDays <= STARTED_WITHIN_DAYS) return i.isOwner || i.commits > 0 ? "started" : null;
  if (i.isOwner || i.firstCommitAt === null || !i.reachesBack) return null;
  return (i.now - i.firstCommitAt) / DAY <= JOINED_WITHIN_DAYS ? "joined" : null;
}

/** A builder's track record over the calls made on their repos. A call is a hit when either window hit. */
export function hitRate(
  calls: {
    s: number;
    s7: number | null;
    s30: number | null;
    /** When each grade was recorded: graded with no reading means the repo was gone at the mark, a miss. */
    c7?: string | null;
    c30?: string | null;
  }[],
): {
  calls: number;
  resolved: number;
  hits: number;
  rate: number | null;
} {
  let resolved = 0;
  let hits = 0;
  for (const c of calls) {
    const week = callOutcome(c.s, c.s7, HIT_7D, c.c7 ?? null);
    const month = callOutcome(c.s, c.s30, HIT_30D, c.c30 ?? null);
    if (week === "pending" && month === "pending") continue;
    resolved += 1;
    if (week === "hit" || month === "hit") hits += 1;
  }
  return { calls: calls.length, resolved, hits, rate: resolved === 0 ? null : hits / resolved };
}

/** Deterministic force layout: linked nodes pull together, all nodes push apart. Same input, same picture. */
export function layoutGraph(
  ids: string[],
  links: [string, string][],
  w = 1000,
  h = 640,
  steps = 240,
): Map<string, { x: number; y: number }> {
  const n = ids.length;
  const pos = ids.map((_, i) => {
    const r = Math.sqrt((i + 0.5) / Math.max(n, 1)) * Math.min(w, h) * 0.45;
    const a = i * 2.39996;
    return { x: w / 2 + r * Math.cos(a), y: h / 2 + r * Math.sin(a) };
  });
  const index = new Map(ids.map((id, i) => [id, i]));
  const edges: [number, number][] = [];
  for (const [a, b] of links) {
    const i = index.get(a);
    const j = index.get(b);
    if (i !== undefined && j !== undefined && i !== j) edges.push([i, j]);
  }
  // Bigger graphs get a shorter ideal edge, so leaf repos settle near their builder instead of piling on the frame.
  const k =
    Math.sqrt((w * h) / Math.max(n, 1)) * 0.75 * Math.min(1, (120 / Math.max(n, 1)) ** 0.75);
  for (let s = 0; s < steps; s += 1) {
    const limit = (1 - s / steps) * k * 0.5 + 0.5;
    const d = pos.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const dx = pos[i]!.x - pos[j]!.x;
        const dy = pos[i]!.y - pos[j]!.y;
        const dist = Math.max(Math.hypot(dx, dy), 0.01);
        const f = (0.3 * k * k) / dist / dist;
        d[i]!.x += dx * f;
        d[i]!.y += dy * f;
        d[j]!.x -= dx * f;
        d[j]!.y -= dy * f;
      }
    }
    for (const [i, j] of edges) {
      const dx = pos[i]!.x - pos[j]!.x;
      const dy = pos[i]!.y - pos[j]!.y;
      const f = Math.hypot(dx, dy) / k;
      d[i]!.x -= dx * f;
      d[i]!.y -= dy * f;
      d[j]!.x += dx * f;
      d[j]!.y += dy * f;
    }
    for (let i = 0; i < n; i += 1) {
      const p = pos[i]!;
      const fx = d[i]!.x + (w / 2 - p.x) * 0.12;
      const fy = d[i]!.y + (h / 2 - p.y) * 0.2;
      const len = Math.max(Math.hypot(fx, fy), 0.01);
      const move = Math.min(len, limit);
      p.x = Math.min(w - 80, Math.max(60, p.x + (fx / len) * move));
      p.y = Math.min(h - 28, Math.max(36, p.y + (fy / len) * move));
    }
  }
  return new Map(ids.map((id, i) => [id, { x: Math.round(pos[i]!.x), y: Math.round(pos[i]!.y) }]));
}

/**
 * Accounts that show up in commit data but aren't people building the repo: AI co-author tags
 * (a "Co-authored-by: Claude" line makes "claude" look like the busiest builder on the site),
 * GitHub's own web-commit account, and bots. The graph leaves them out and says how many.
 */
const TOOL_ACCOUNTS = new Set([
  "claude",
  "claude-code",
  "anthropic-claude",
  "copilot",
  "copilot-swe-agent",
  "github-copilot",
  "web-flow",
  "github-actions",
  "dependabot",
  "renovate",
  "renovate-bot",
  "cursoragent",
  "cursor-agent",
  "codex",
  "chatgpt-codex-connector",
  "openai-codex",
  "devin-ai-integration",
  "gemini-code-assist",
  "google-labs-jules",
  "jules",
  "coderabbitai",
  "sweep-ai",
  "openhands",
  "openhands-agent",
  "aider",
  "lovable-dev",
  "gpt-engineer-app",
  "v0",
  "bolt-new",
]);

/** True for an AI co-author tag, GitHub's web-commit account or a bot, which the builder graph and builder moves leave out. */
export function isToolAccount(login: string): boolean {
  const l = login.toLowerCase();
  return TOOL_ACCOUNTS.has(l) || l.endsWith("[bot]") || l.endsWith("-bot[bot]");
}

/** Most builders the graph draws, after tool accounts are taken out. */
export const GRAPH_MAX_BUILDERS = 45;

type GraphIn = {
  builders: { login: string; repos: number; commits: number; followers: number | null }[];
  repos: { id: number }[];
  links: { login: string; repo_id: number; commits: number }[];
};

/**
 * Takes tool accounts out of a builder graph read, keeps the `max` most connected people and
 * drops repos left with nobody. `left_out` lists the tool accounts that were taken out.
 */
export function peopleOnly<G extends GraphIn>(
  g: G,
  max = GRAPH_MAX_BUILDERS,
): G & { left_out: string[] } {
  const left_out = g.builders.filter((b) => isToolAccount(b.login)).map((b) => b.login);
  const builders = g.builders.filter((b) => !isToolAccount(b.login)).slice(0, max);
  const keep = new Set(builders.map((b) => b.login));
  const links = g.links.filter((l) => keep.has(l.login));
  const used = new Set(links.map((l) => l.repo_id));
  const repos = g.repos.filter((r) => used.has(r.id)) as G["repos"];
  return { ...g, builders, links, repos, left_out };
}

/** The builder graph's drawing size. */
export const GRAPH_W = 1000;
export const GRAPH_H = 720;

/**
 * Node positions for the builder graph, keyed `b:<login>` and `r:<repo id>`.
 * Worked out once on the server (the layout is O(n^2) per step) so phones don't redo it while loading.
 */
export function graphPositions(g: {
  builders: { login: string }[];
  repos: { id: number }[];
  links: { login: string; repo_id: number }[];
}): Record<string, [number, number]> {
  const ids = [...g.builders.map((b) => `b:${b.login}`), ...g.repos.map((r) => `r:${r.id}`)];
  const links = g.links.map((l) => [`b:${l.login}`, `r:${l.repo_id}`] as [string, string]);
  const out: Record<string, [number, number]> = {};
  for (const [id, p] of layoutGraph(ids, links, GRAPH_W, GRAPH_H)) out[id] = [p.x, p.y];
  return out;
}

export type FollowTotal = { login: string; follows: number; recent: number };

/**
 * Most followed counts follows made on Omnivarus, never GitHub followers.
 * Ranked by follows gained in the last 7 days, then by total; builders nobody follows are left out.
 */
/** Below this many follows in total, Most followed lists builders without numbered ranks: a handful of follows can't rank anyone. */
export const FOLLOW_RANK_MIN = 25;

export function followTrend(rows: FollowTotal[]) {
  const followed = rows.filter((r) => r.follows > 0);
  const total = followed.reduce((sum, r) => sum + r.follows, 0);
  const rankable = total >= FOLLOW_RANK_MIN;
  // Too few follows: list by total follows, then name, so a single new follow can't put anyone "on top this week".
  const ranked = followed.sort(
    (a, b) =>
      (rankable ? b.recent - a.recent : 0) ||
      b.follows - a.follows ||
      a.login.localeCompare(b.login),
  );
  return {
    ranked,
    rankable,
    total,
    recent: ranked.reduce((sum, r) => sum + r.recent, 0),
  };
}

/** The builder cards' yardstick sits at this percentile of the list's best-repo momentum, so one runaway repo can't flatten every bar. */
export const CARD_YARDSTICK_PERCENTILE = 0.9;

/** Best-repo momentum at the yardstick percentile of a list (nearest rank). Zero for an empty list. */
export function momentumYardstick(values: number[]): number {
  const sorted = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const idx = Math.ceil(CARD_YARDSTICK_PERCENTILE * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))] ?? 0;
}

/** A builder's best-repo momentum as a whole-number percent of the yardstick, capped at 0 to 100. Null when there is nothing to compare against. */
export function momentumShare(momentum: number, top: number): number | null {
  if (!Number.isFinite(momentum) || !Number.isFinite(top) || top <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((momentum / top) * 100)));
}

/** The text a shared builder profile carries: who, how many tracked repos, and their loudest one. */
export function builderShareText(login: string, repos: number, topRepo: string | null): string {
  const count = `${repos} tracked ${repos === 1 ? "repo" : "repos"}`;
  return topRepo
    ? interpolate(msg("{login} on Omnivarus: {count}, loudest is {topRepo}."), {
        login,
        count,
        topRepo,
      })
    : interpolate(msg("{login} on Omnivarus: {count}."), { login, count });
}

/**
 * A repo the Builders lists may use: not flagged by the malware guard and not adult content.
 * The same exclusion as the Screener; the SQL side is the `repos_listed` view.
 */
export function isListedRepo(repo: {
  full_name: string;
  description: string | null;
  topics: string[] | null;
  flagged: boolean;
}): boolean {
  return !repo.flagged && !isAdult(repo);
}

export type AuthorRepoRow = {
  owner: string;
  name: string;
  avatar_url: string | null;
  sector: string | null;
  stars: number;
  momentum: number | null;
};

/**
 * A builder's ranking momentum: the momentum of their best repo, counting only repos above zero.
 * The same repo the profile calls their top repo. Owning more repos never adds up, and a falling
 * repo never pulls a builder down.
 */
export function bestRepoMomentum(values: (number | null)[]): number {
  return values.reduce<number>(
    (best, m) => (m !== null && Number.isFinite(m) && m > best ? m : best),
    0,
  );
}

/** Builders ranked by their best repo's momentum (above zero), ties by stars then name: the Builders page's full list. */
export function rankAuthors(rows: AuthorRepoRow[]) {
  const by = new Map<
    string,
    {
      owner: string;
      avatar_url: string | null;
      repos: number;
      stars: number;
      ms: (number | null)[];
      top: AuthorRepoRow;
    }
  >();
  for (const r of rows) {
    const m = r.momentum ?? 0;
    const a = by.get(r.owner);
    if (!a) {
      by.set(r.owner, {
        owner: r.owner,
        avatar_url: r.avatar_url,
        repos: 1,
        stars: r.stars,
        ms: [r.momentum],
        top: r,
      });
      continue;
    }
    a.repos += 1;
    a.stars += r.stars;
    a.ms.push(r.momentum);
    if (m > (a.top.momentum ?? 0)) {
      a.top = r;
      a.avatar_url = r.avatar_url ?? a.avatar_url;
    }
  }
  return [...by.values()]
    .map((a) => ({
      owner: a.owner,
      avatar_url: a.avatar_url,
      repos: a.repos,
      stars: a.stars,
      momentum: Math.round(bestRepoMomentum(a.ms) * 10) / 10,
      top_repo: a.top.name,
      top_sector: a.top.sector ?? "Uncatalogued",
    }))
    .sort((x, y) => y.momentum - x.momentum || y.stars - x.stars || x.owner.localeCompare(y.owner));
}

/** One page of a momentum-ranked list, with what the page needs to show it without the rest. */
export function authorsPage<T extends { momentum: number }>(
  ranked: T[],
  requested: number,
  asc: boolean,
  size = 25,
) {
  const total = ranked.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, Math.floor(requested) || 1), pages);
  const offset = (page - 1) * size;
  const ordered = asc ? [...ranked].reverse() : ranked;
  const rows = ordered.slice(offset, offset + size).map((row, i) => ({
    ...row,
    // Lowest first flips the order only; each row keeps its momentum rank.
    rank: asc ? total - (offset + i) : offset + i + 1,
  }));
  return {
    total,
    page,
    pages,
    offset,
    rows,
    podium: ranked.slice(0, 3),
    yardstick: momentumYardstick(ranked.map((a) => a.momentum)),
  };
}

/** A ranked builder as the Builders page uses it. */
export type RankedAuthor = {
  owner: string;
  avatar_url: string | null;
  repos: number;
  stars: number;
  momentum: number;
  top_repo: string;
  top_sector: string;
};

const AVATAR_PREFIX = "https://avatars.githubusercontent.com/";

/**
 * The saved Builders ranking, packed as rows of values instead of objects with repeated field
 * names, and with the shared avatar address left off: about half the size, so every visitor's
 * read of the saved row is faster. `unpackAuthors` gives back exactly what went in.
 */
export type PackedAuthors = {
  v: 2;
  rows: [string, string | null, number, number, number, string, string][];
};

export function packAuthors(list: RankedAuthor[]): PackedAuthors {
  return {
    v: 2,
    rows: list.map((a) => [
      a.owner,
      a.avatar_url?.startsWith(AVATAR_PREFIX)
        ? a.avatar_url.slice(AVATAR_PREFIX.length)
        : a.avatar_url === null
          ? null
          : `=${a.avatar_url}`,
      a.repos,
      a.stars,
      a.momentum,
      a.top_repo,
      a.top_sector,
    ]),
  };
}

export function unpackAuthors(packed: PackedAuthors): RankedAuthor[] {
  return packed.rows.map(([owner, av, repos, stars, momentum, top_repo, top_sector]) => ({
    owner,
    avatar_url: av === null ? null : av.startsWith("=") ? av.slice(1) : `${AVATAR_PREFIX}${av}`,
    repos,
    stars,
    momentum,
    top_repo,
    top_sector,
  }));
}
