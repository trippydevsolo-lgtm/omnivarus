// Server-only: reads for builder profiles, rising builders, builder moves and the builder graph.
// `repo_builders` is not readable from the browser, so these go through the admin client and return plain rows.
import { hitRate, isListedRepo, risingRatio, type FollowTotal } from "./builders";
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
  return {
    owner: author?.owner ?? login,
    avatar_url: author?.avatar_url ?? `https://github.com/${login}.png?v=4`,
    repos: author?.repos ?? [],
    followers: p.followers,
    follows: follows.count ?? 0,
    contributes: p.contributes,
    collaborators: p.collaborators,
    record: hitRate(p.calls),
  };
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

export async function loadBuilders() {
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
  return {
    rising: ((rising.data as unknown as RisingRow[] | null) ?? [])
      .flatMap((r) => {
        const ratio = risingRatio(r.rate, r.median, r.older);
        return ratio === null ? [] : [{ ...r, ratio }];
      })
      .slice(0, 12),
    // Same exclusion as the Screener: no flagged or adult-content repos in builder moves.
    moves: ((moves.data as unknown as MoveRow[] | null) ?? [])
      .flatMap((m) =>
        m.repos && isListedRepo(m.repos)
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

export async function loadGraph(): Promise<BuilderGraph> {
  const { data, error } = await (await admin()).rpc("builder_graph", { max_builders: 30 });
  if (error) console.error("Builder graph failed", error.message);
  return (data as unknown as BuilderGraph | null) ?? { builders: [], repos: [], links: [] };
}

/** Follows made on Omnivarus per builder: totals only, never who follows whom. */
export async function loadFollowTotals(): Promise<FollowTotal[]> {
  const { data, error } = await (await admin()).rpc("follow_totals", { max_rows: 100 });
  if (error) console.error("Follow totals failed", error.message);
  return (data as unknown as FollowTotal[] | null) ?? [];
}
