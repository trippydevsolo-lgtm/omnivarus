// Server-only: reads for builder profiles, rising builders, builder moves and the builder graph.
// `repo_builders` is not readable from the browser, so these go through the admin client and return plain rows.
import { builderCommitters, type CommitterRowIn } from "@/lib/builder-committers";
import { builderLicences } from "@/lib/builder-licences";
import { builderSectorRank, mainSector, type RankRepoIn } from "@/lib/builder-sector-rank";
import { builderFollowers, type FollowerReading } from "@/lib/builder-followers";
import { builderMoves, type MoveRowIn } from "@/lib/builder-moves";
import { builderUpkeep } from "@/lib/builder-upkeep";
import {
  graphPositions,
  hitRate,
  isListedRepo,
  isToolAccount,
  peopleOnly,
  risingRatio,
  type FollowTotal,
} from "./builders";
import { builderCalls, type BuilderCallInput } from "./builder-calls";
import { builderGrowth, growthFromDay, type StarReading } from "./builder-growth";
import { loadAuthor } from "./radar.server";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
const LOGIN_RE = /^[A-Za-z0-9-]{1,39}$/;

type HiddenFields = { flagged: boolean; description: string | null; topics: string[] | null };
type RepoRef = { full_name: string; owner: string; name: string; stars: number; sector: string };
type Profile = {
  followers: number | null;
  contributes: (RepoRef & { commits: number })[];
  collaborators: { login: string; shared: number }[];
  calls: { s: number; s7: number | null; s30: number | null }[];
};

/** One builder: the repos they own, where else they commit, who they build with and how calls on their repos went. */
export async function loadBuilder(login: string) {
  if (!LOGIN_RE.test(login)) return null;
  const db = await admin();
  const [author, profile, follows] = await Promise.all([
    loadAuthor(login),
    db.rpc("builder_profile", { who: login }),
    // LOGIN_RE allows no wildcard characters, so ilike is a case-insensitive exact match.
    db
      .from("followed_builders")
      .select("login", { count: "exact", head: true })
      .ilike("login", login),
  ]);
  if (profile.error) console.error("Builder profile failed", profile.error.message);
  const p = (profile.data as unknown as Profile | null) ?? {
    followers: null,
    contributes: [],
    collaborators: [],
    calls: [],
  };
  if (!author && p.contributes.length === 0) return null;
  const now = Date.now();
  const main = author ? mainSector(author.repos) : null;
  const [calls, readings, moves, followerDays, committerRows, sectorRows] = await Promise.all([
    loadBuilderCalls(author?.repos ?? []),
    loadBuilderReadings(author?.repos ?? [], now),
    loadBuilderMoves(login),
    loadFollowerReadings(login),
    loadCommitters(author?.repos ?? []),
    main ? loadSectorRepos(main) : Promise.resolve(null),
  ]);
  return {
    owner: author?.owner ?? login,
    avatar_url: author?.avatar_url ?? `https://github.com/${login}.png?v=4`,
    repos: author?.repos ?? [],
    followers: p.followers,
    follows: follows.count ?? 0,
    contributes: p.contributes,
    collaborators: p.collaborators,
    // One source for the list and the rate, so the two always agree. If the Calls read fails, the
    // rate falls back to the profile's own call rows and the list is left out.
    record: calls
      ? hitRate(
          calls.rows.map((c) => ({
            s: c.stars_at_call,
            s7: c.stars_7d,
            s30: c.stars_30d,
            c7: c.checked_7d_at,
            c30: c.checked_30d_at,
          })),
        )
      : hitRate(p.calls),
    calls: calls?.list ?? [],
    // Null when the readings could not be read: the profile then leaves the daily growth out.
    growth: readings ? builderGrowth(readings, now) : null,
    upkeep: builderUpkeep(author?.repos ?? [], now),
    licences: builderLicences(author?.repos ?? []),
    // Null when none are recorded or the read fails: the profile then leaves Recent moves out.
    moves: moves ? builderMoves(moves, now) : null,
    // Null when there are too few readings or the read fails: the profile then leaves the panel out.
    followerHistory: followerDays ? builderFollowers(followerDays) : null,
    // Null when no person was seen committing or the read fails: the profile leaves the panel out.
    committers: committerRows && author ? builderCommitters(committerRows, author.owner) : null,
    // Null without a main sector or when the read fails: the profile leaves the panel out.
    sectorRank:
      main && sectorRows && author ? builderSectorRank(author.owner, main, sectorRows) : null,
  };
}

/** Most repos one sector read takes; the largest sector has about 190 today. */
const SECTOR_REPOS_MAX = 2000;

/** Every listed repo in one sector, for ranking builders there. Null when the read fails. */
async function loadSectorRepos(sector: string): Promise<RankRepoIn[] | null> {
  const db = await admin();
  const { data, error } = await db
    .from("repos")
    .select("owner, sector, stars, v7d, v7d_measured, full_name, description, topics, flagged")
    .eq("sector", sector)
    .eq("flagged", false)
    .limit(SECTOR_REPOS_MAX);
  if (error) {
    console.error("Builder sector rank failed", error.message);
    return null;
  }
  return ((data ?? []) as (RankRepoIn & HiddenFields & { full_name: string })[]).filter(
    isListedRepo,
  );
}

/** Most committer rows one profile reads; the busiest owner has about 100 today. */
const COMMITTER_ROWS_MAX = 3000;

/** Sampled commit counts per person on the builder's own tracked repos. Null when the read fails. */
async function loadCommitters(repos: { id: number }[]): Promise<CommitterRowIn[] | null> {
  if (repos.length === 0) return [];
  const db = await admin();
  const { data, error } = await db
    .from("repo_builders")
    .select("repo_id, login, commits")
    .in(
      "repo_id",
      repos.map((r) => r.id),
    )
    .gt("commits", 0)
    .limit(COMMITTER_ROWS_MAX);
  if (error) {
    console.error("Builder committers failed", error.message);
    return null;
  }
  return (data ?? []) as CommitterRowIn[];
}

/** Most daily follower readings one profile reads; Omnivarus has saved them since 14 Dec 2026. */
const FOLLOWER_DAYS_MAX = 120;

/** The builder's saved follower counts, one a day, newest first. Null when the read fails. */
async function loadFollowerReadings(login: string): Promise<FollowerReading[] | null> {
  const db = await admin();
  // LOGIN_RE allows no wildcard characters, so ilike is a case-insensitive exact match.
  const { data, error } = await db
    .from("builder_followers")
    .select("day, followers")
    .ilike("login", login)
    .order("day", { ascending: false })
    .limit(FOLLOWER_DAYS_MAX);
  if (error) {
    console.error("Builder follower readings failed", error.message);
    return null;
  }
  return (data ?? []) as FollowerReading[];
}

/** Most moves one profile reads; the busiest account has about 20 today. */
const MOVES_MAX = 60;

/** This builder's recorded moves on listed repos (no flagged or adult-content repos). Null when the read fails. */
async function loadBuilderMoves(login: string): Promise<MoveRowIn[] | null> {
  // AI co-author tags and bots make no moves; older saved rows for them are not shown.
  if (isToolAccount(login)) return [];
  const db = await admin();
  // LOGIN_RE allows no wildcard characters, so ilike is a case-insensitive exact match.
  const { data, error } = await db
    .from("repo_builders")
    .select(
      "move, moved_at, first_commit_at, repos(full_name, owner, name, sector, flagged, description, topics)",
    )
    .ilike("login", login)
    .not("move", "is", null)
    .not("moved_at", "is", null)
    .order("moved_at", { ascending: false })
    .limit(MOVES_MAX);
  if (error) {
    console.error("Builder moves failed", error.message);
    return null;
  }
  type Row = {
    move: "started" | "joined";
    moved_at: string;
    first_commit_at: string | null;
    repos: (Omit<RepoRef, "stars"> & HiddenFields) | null;
  };
  return ((data ?? []) as unknown as Row[]).flatMap((r) =>
    r.repos && isListedRepo(r.repos)
      ? [
          {
            move: r.move,
            moved_at: r.moved_at,
            first_commit_at: r.first_commit_at,
            repo: {
              full_name: r.repos.full_name,
              owner: r.repos.owner,
              name: r.repos.name,
              sector: r.repos.sector,
            },
          },
        ]
      : [],
  );
}

/** Most repos whose readings a profile reads; the largest builder tracks 17 today. */
const GROWTH_MAX_REPOS = 40;
const READINGS_PAGE = 1000;
const READINGS_MAX_PAGES = 8;

/** Saved star readings of the builder's tracked repos since the day before the first bar. Null when a read fails. */
async function loadBuilderReadings(
  repos: { id: number }[],
  now: number,
): Promise<StarReading[] | null> {
  if (repos.length === 0) return [];
  const db = await admin();
  const ids = repos.slice(0, GROWTH_MAX_REPOS).map((r) => r.id);
  const from = `${growthFromDay(now)}T00:00:00Z`;
  const out: StarReading[] = [];
  for (let page = 0; page < READINGS_MAX_PAGES; page++) {
    const { data, error } = await db
      .from("repo_snapshots")
      .select("repo_id, taken_at, stars")
      .in("repo_id", ids)
      .gte("taken_at", from)
      .order("repo_id", { ascending: true })
      .order("taken_at", { ascending: true })
      .range(page * READINGS_PAGE, page * READINGS_PAGE + READINGS_PAGE - 1);
    if (error) {
      console.error("Builder readings failed", error.message);
      return null;
    }
    out.push(...((data ?? []) as StarReading[]));
    if (!data || data.length < READINGS_PAGE) return out;
  }
  // Too many readings to read in full: a partial week would undercount, so show none.
  return null;
}

/** Calls on the builder's tracked repos, numbered the same way as /calls/<n>. Null when a read fails. */
async function loadBuilderCalls(repos: { id: number; stars: number }[]) {
  if (repos.length === 0) return { rows: [], list: [] };
  const db = await admin();
  const ids = repos.slice(0, 500).map((r) => r.id);
  const [mine, order] = await Promise.all([
    db
      .from("calls")
      .select(
        "id, repo_id, full_name, called_at, stars_at_call, stars_7d, checked_7d_at, stars_30d, checked_30d_at",
      )
      .in("repo_id", ids)
      .limit(200),
    // Every Call's id and time, only to number them; one row a day, so this stays small.
    db.from("calls").select("id, called_at").limit(10_000),
  ]);
  if (mine.error || order.error) {
    console.error("Builder calls failed", mine.error?.message ?? order.error?.message);
    return null;
  }
  const rows = (mine.data ?? []) as BuilderCallInput[];
  const starsNow = new Map(repos.map((r) => [r.id, r.stars]));
  return { rows, list: builderCalls(order.data ?? [], rows, starsNow) };
}

type RisingRow = {
  owner: string;
  avatar_url: string | null;
  name: string;
  sector: string;
  stars: number;
  rate: number;
  repo_created_at: string;
  older: number;
  median: number;
};
type MoveRow = {
  login: string;
  followers: number | null;
  move: "started" | "joined";
  moved_at: string;
  repos: (RepoRef & HiddenFields) | null;
};

/** `report.failed` is set when a read failed, so callers can skip caching a partial answer. */
export async function loadBuilders(report?: { failed: boolean }) {
  const db = await admin();
  const [rising, moves] = await Promise.all([
    db.rpc("rising_builders", { max_rows: 60 }),
    db
      .from("repo_builders")
      .select(
        "login, followers, move, moved_at, repos(full_name, owner, name, stars, sector, flagged, description, topics)",
      )
      .not("move", "is", null)
      .order("moved_at", { ascending: false })
      .limit(80),
  ]);
  if (rising.error) console.error("Rising builders failed", rising.error.message);
  if (moves.error) console.error("Builder moves failed", moves.error.message);
  if (report && (rising.error || moves.error)) report.failed = true;
  return {
    rising: ((rising.data as unknown as RisingRow[] | null) ?? [])
      .flatMap((r) => {
        const ratio = risingRatio(r.rate, r.median, r.older);
        return ratio === null ? [] : [{ ...r, ratio }];
      })
      .slice(0, 12),
    // Same exclusion as the Screener: no flagged or adult-content repos in builder moves. Rows saved
    // before tool accounts stopped making moves (30 Dec 2026) are left out here too.
    moves: ((moves.data as unknown as MoveRow[] | null) ?? [])
      .flatMap((m) =>
        m.repos && isListedRepo(m.repos) && !isToolAccount(m.login)
          ? [
              {
                login: m.login,
                followers: m.followers,
                move: m.move,
                moved_at: m.moved_at,
                repo: {
                  full_name: m.repos.full_name,
                  owner: m.repos.owner,
                  name: m.repos.name,
                  stars: m.repos.stars,
                  sector: m.repos.sector,
                },
              },
            ]
          : [],
      )
      .slice(0, 24),
  };
}

export type BuilderGraph = {
  builders: { login: string; repos: number; commits: number; followers: number | null }[];
  repos: {
    id: number;
    full_name: string;
    owner: string;
    name: string;
    sector: string;
    stars: number;
  }[];
  links: { login: string; repo_id: number; commits: number }[];
};

/**
 * The builder graph: reads the 60 most connected accounts (the most the database function gives),
 * takes out AI co-author tags and bots, and keeps the most connected people.
 */
export async function loadGraph(): Promise<BuilderGraph & { left_out: string[] }> {
  const { data, error } = await (await admin()).rpc("builder_graph", { max_builders: 60 });
  if (error) console.error("Builder graph failed", error.message);
  const g = (data as unknown as BuilderGraph | null) ?? { builders: [], repos: [], links: [] };
  return peopleOnly(g);
}

/** Saved builder graph row in `page_snapshots`. Bump the version when the answer's shape changes. */
export const GRAPH_SNAPSHOT_KEY = "graph:v2";
/** The graph is refreshed by the hourly tick; a row older than this is rebuilt by the next visitor. */
export const GRAPH_SNAPSHOT_MAX_AGE = 70 * 60_000;

/**
 * The builder graph with node positions worked out. Laying out ~250 nodes takes about a second,
 * so it runs in the hourly refresh and the answer is saved, not on every visit. Throws on an
 * empty graph so an empty answer is never saved.
 */
export async function buildGraph() {
  const g = await loadGraph();
  if (g.builders.length === 0) throw new Error("empty graph");
  return { ...g, pos: graphPositions(g) };
}

/** Follows made on Omnivarus per builder: totals only, never who follows whom. */
export async function loadFollowTotals(report?: { failed: boolean }): Promise<FollowTotal[]> {
  const { data, error } = await (await admin()).rpc("follow_totals", { max_rows: 100 });
  if (error) console.error("Follow totals failed", error.message);
  if (report && error) report.failed = true;
  return (data as unknown as FollowTotal[] | null) ?? [];
}
