// Server-only: the jobs behind the Early Signal — hourly readings, the discovery sweep,
// outside evidence (Hacker News, contributors, notable stargazers) and the score update.
import type { Json } from "@/integrations/supabase/types";
import { CALL_MIN_CONFIDENCE, CALL_THRESHOLD, NOTABLE_FOLLOWERS, computeEarly, type Ext } from "./early";
import { LIST_COLS, daysAgo, gh, publicDb, runSweep, toRow, withSparks, type GhRepo } from "./radar.server";
import { guessSector } from "./sectors";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

/** Lets one caller through per gap, so overlapping visitors and schedules never double the work. */
async function claim(job: string, gapSeconds: number): Promise<boolean> {
  const { data } = await (await admin()).rpc("claim_job", { job, min_gap_seconds: gapSeconds });
  return data === true;
}

async function pooled<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

type GqlRepo = { databaseId: number; stargazerCount: number; forkCount: number; pushedAt: string | null; isArchived: boolean };

/** The hourly readings are split into this many parts, one scheduled call each, so every call finishes in seconds. */
export const READING_PARTS = 8;

/** Fresh star and fork counts for one part of the tracked repos, 100 per GitHub request. */
export async function refreshReadings(part: number, minGapSeconds = 50 * 60): Promise<number> {
  if (!(await claim(`readings:${part}`, minGapSeconds))) return 0;
  const db = await admin();
  const repos: { id: number; owner: string; name: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("repos").select("id, owner, name").eq("archived", false).order("id").range(from, from + 999);
    repos.push(...(data ?? []).filter((r) => r.id % READING_PARTS === part));
    if (!data || data.length < 1000) break;
  }
  const chunks: (typeof repos)[] = [];
  for (let i = 0; i < repos.length; i += 100) chunks.push(repos.slice(i, i + 100));
  const counts = (
    await pooled(chunks, 10, async (chunk) => {
      const query = `{ ${chunk
        .map((r, i) => `r${i}: repository(owner: ${JSON.stringify(r.owner)}, name: ${JSON.stringify(r.name)}) { databaseId stargazerCount forkCount pushedAt isArchived }`)
        .join(" ")} }`;
      const res = await gh<{ data: Record<string, GqlRepo | null> | null }>("/graphql", { query });
      return chunk.flatMap((r, i) => {
        const g = res?.data?.[`r${i}`];
        // A different id under the same name is a recreated repo; the next sector sweep sorts that out.
        return g && g.databaseId === r.id ? [{ id: r.id, stars: g.stargazerCount, forks: g.forkCount, pushed_at: g.pushedAt, archived: g.isArchived }] : [];
      });
    })
  ).flat();
  if (counts.length === 0) return 0;
  const { data, error } = await db.rpc("ingest_counts", { payload: counts as unknown as Json });
  if (error) console.error("Readings refresh failed", error.message);
  return data ?? 0;
}

/** Daily: newly created repos already picking up stars, whether or not any sector sweep would find them. */
export async function discover(): Promise<number> {
  if (!(await claim("discovery", 20 * 3600))) return 0;
  const queries = [`created:>${daysAgo(7)} stars:>40`, `created:>${daysAgo(30)} stars:>200 pushed:>${daysAgo(3)}`];
  const found = (
    await Promise.all(
      queries.map((q) => gh<{ items: GhRepo[] }>(`/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=100`)),
    )
  ).flatMap((r) => r?.items ?? []);
  const rows = [...new Map(found.map((r) => [r.id, toRow(r, guessSector(r.topics ?? [], r.language))])).values()];
  if (rows.length === 0) return 0;
  const db = await admin();
  const ids = rows.map((r) => r.id);
  const { data: known } = await db.from("repos").select("id").in("id", ids);
  const knownIds = new Set((known ?? []).map((k) => k.id));
  const { error } = await db.rpc("ingest_repos", { payload: rows as unknown as Json });
  if (error) {
    console.error("Discovery sweep failed", error.message);
    return 0;
  }
  const fresh = ids.filter((id) => !knownIds.has(id));
  if (fresh.length > 0) await db.from("repos").update({ found_by: "discovery" }).in("id", fresh);
  return fresh.length;
}

type GhEvent = { type: string; actor: { login: string } | null };
type GhCommitLite = { commit: { author: { name: string; date: string } | null }; author: { login: string } | null };
type HnHit = { objectID: string; title: string | null; url: string | null; points: number | null; num_comments: number | null; created_at: string };

async function hackerNews(fullName: string): Promise<NonNullable<Ext["hn"]> | null> {
  try {
    const res = await fetch(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(`github.com/${fullName}`)}&restrictSearchableAttributes=url&tags=story&hitsPerPage=20`,
    );
    if (!res.ok) {
      console.error(`Hacker News search failed [${res.status}] for ${fullName}`);
      return null;
    }
    const needle = `github.com/${fullName.toLowerCase()}`;
    const hits = ((await res.json()) as { hits: HnHit[] }).hits.filter((h) => (h.url ?? "").toLowerCase().includes(needle));
    const top = [...hits].sort((a, b) => (b.points ?? 0) - (a.points ?? 0))[0];
    return {
      stories: hits.length,
      points: hits.reduce((s, h) => s + (h.points ?? 0), 0),
      comments: hits.reduce((s, h) => s + (h.num_comments ?? 0), 0),
      latest_at: hits.map((h) => h.created_at).sort().at(-1) ?? null,
      top_id: top?.objectID ?? null,
      top_title: top?.title ? top.title.slice(0, 140) : null,
    };
  } catch (error) {
    console.error("Hacker News search failed", error);
    return null;
  }
}

async function evidenceFor(fullName: string): Promise<Ext> {
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [events, commits, hn] = await Promise.all([
    gh<GhEvent[]>(`/repos/${fullName}/events?per_page=100`),
    gh<GhCommitLite[]>(`/repos/${fullName}/commits?since=${since}&per_page=100`),
    hackerNews(fullName),
  ]);

  // Recent stargazers come from the repo's public activity feed; follower counts in one extra request.
  let notable: Ext["notable"] = null;
  if (events) {
    const logins = [...new Set(events.filter((e) => e.type === "WatchEvent" && e.actor && /^[A-Za-z0-9-]+$/.test(e.actor.login)).map((e) => e.actor!.login))].slice(0, 40);
    if (logins.length === 0) {
      notable = { count: 0, sampled: 0, names: [] };
    } else {
      const query = `{ ${logins.map((l, i) => `u${i}: user(login: ${JSON.stringify(l)}) { followers { totalCount } }`).join(" ")} }`;
      const res = await gh<{ data: Record<string, { followers: { totalCount: number } } | null> | null }>("/graphql", { query });
      if (res?.data) {
        const big = logins
          .map((login, i) => ({ login, followers: res.data?.[`u${i}`]?.followers.totalCount ?? 0 }))
          .filter((u) => u.followers >= NOTABLE_FOLLOWERS)
          .sort((a, b) => b.followers - a.followers);
        notable = { count: big.length, sampled: logins.length, names: big.slice(0, 3).map((u) => u.login) };
      }
    }
  }

  // New contributors: authors whose first commit in the sample is under two weeks old.
  // Only counted when the sample reaches back further than that, so "first" means something.
  let newContributors: number | null = null;
  let commits7d: number | null = null;
  if (commits) {
    const now = Date.now();
    const first = new Map<string, number>();
    let oldest = now;
    commits7d = 0;
    for (const c of commits) {
      if (!c.commit.author) continue;
      const at = new Date(c.commit.author.date).getTime();
      const who = c.author?.login ?? c.commit.author.name;
      first.set(who, Math.min(first.get(who) ?? Infinity, at));
      oldest = Math.min(oldest, at);
      if (at >= now - 7 * 86_400_000) commits7d += 1;
    }
    const cutoff = now - 14 * 86_400_000;
    if (commits.length < 100 || oldest < cutoff) {
      newContributors = oldest < cutoff ? [...first.values()].filter((at) => at >= cutoff).length : 0;
    }
  }
  return { hn, notable, new_contributors: newContributors, commits_7d: commits7d };
}

/** Gathers outside evidence for the most promising repos that have none yet, or whose evidence is 3 days old. */
export async function enrich(limit = 10): Promise<number> {
  if (!(await claim("enrich", 50 * 60))) return 0;
  const db = await admin();
  const stale = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const due = () => db.from("repos").select("id, full_name").eq("archived", false).or(`ext_at.is.null,ext_at.lt.${stale}`);
  // Half by score once scores are out of warm-up (a call needs evidence), the rest by raw momentum.
  const [byScore, byMomentum] = await Promise.all([
    due().gte("early_days", 7).order("early_score", { ascending: false, nullsFirst: false }).limit(Math.ceil(limit / 2)),
    due().order("momentum", { ascending: false }).order("stars", { ascending: false }).limit(limit),
  ]);
  const data = [...new Map([...(byScore.data ?? []), ...(byMomentum.data ?? [])].map((r) => [r.id, r])).values()].slice(0, limit);
  await Promise.all(
    data.map(async (r) => {
      const ext = await evidenceFor(r.full_name);
      await db.from("repos").update({ ext: ext as unknown as Json, ext_at: new Date().toISOString() }).eq("id", r.id);
    }),
  );
  return data.length;
}

type InputRow = {
  id: number; stars: number; forks: number; pushed_at: string | null; days: number;
  s1: number | null; s7: number | null; f1: number | null; f7: number | null; c7: number | null; ext: Ext | null;
};

/** Recomputes every repo's Early Signal, logs new calls and fills in 7- and 30-day outcomes. */
export async function recompute(): Promise<{ updated: number; calls: number } | null> {
  if (!(await claim("early", 50 * 60))) return null;
  const db = await admin();
  const { data, error } = await db.rpc("early_inputs");
  if (error) {
    console.error("Early Signal inputs failed", error.message);
    return null;
  }
  const now = Date.now();
  const payload = (data as unknown as InputRow[]).map((r) => {
    const e = computeEarly({ stars: r.stars, forks: r.forks, s1: r.s1, s7: r.s7, f1: r.f1, f7: r.f7, days: r.days, pushedAt: r.pushed_at, commits7d: r.c7, ext: r.ext, now });
    return { id: r.id, score: e.score, conf: e.conf, days: r.days, parts: { p: e.parts, f: e.facts } };
  });
  const stored = await db.rpc("store_early", { payload: payload as unknown as Json, threshold: CALL_THRESHOLD, min_conf: CALL_MIN_CONFIDENCE });
  if (stored.error) {
    console.error("Early Signal store failed", stored.error.message);
    return null;
  }
  return stored.data as unknown as { updated: number; calls: number };
}

/** Everything after a sector sweep. Each step holds its own lease, so calling this often is safe. */
export async function runSignals() {
  // The steps that write whole batches of repos run one after another, never side by side.
  const discovered = await discover();
  let readings = 0;
  for (let part = 0; part < READING_PARTS; part += 1) readings += await refreshReadings(part, 100 * 60); // fallback only: the hourly schedule normally gets there first
  const enriched = await enrich();
  const scored = await recompute();
  return { discovered, readings, enriched, scored };
}

/** One named piece of work for the scheduler, which only waits a few seconds per call. */
export async function runJob(job: string, part: number) {
  if (job === "readings") return { readings: await refreshReadings(part) };
  const sweep = await runSweep();
  const discovered = await discover();
  const enriched = await enrich();
  return { sweep, discovered, enriched, scored: await recompute() };
}

const CALL_COLS = "id, repo_id, full_name, called_at, score, confidence, stars_at_call, stars_7d, stars_30d" as const;

/** The public track record, plus what there is to show while scores warm up. */
export async function loadCalls() {
  const db = publicDb();
  const [calls, first, close, evidence, discovered, scored] = await Promise.all([
    db.from("calls").select(CALL_COLS).order("called_at", { ascending: false }).limit(200),
    db.from("repo_snapshots").select("taken_at").order("taken_at", { ascending: true }).limit(1),
    db.from("repos").select(LIST_COLS).gte("early_days", 7).order("early_score", { ascending: false, nullsFirst: false }).limit(8),
    db.from("repos").select(`${LIST_COLS}, ext`).not("ext", "is", null).order("ext_at", { ascending: false }).limit(60),
    db.from("repos").select(LIST_COLS).eq("found_by", "discovery").order("repo_created_at", { ascending: false }).limit(8),
    db.from("repos").select("id", { count: "exact", head: true }).gte("early_days", 7).not("early_score", "is", null),
  ]);
  const withEvidence = (evidence.data ?? [])
    .map(({ ext, ...repo }) => ({ repo, ext: ext as Ext | null }))
    .filter((e) => (e.ext?.hn?.points ?? 0) > 0 || (e.ext?.notable?.count ?? 0) > 0)
    .sort((a, b) => (b.ext?.hn?.points ?? 0) + 100 * (b.ext?.notable?.count ?? 0) - ((a.ext?.hn?.points ?? 0) + 100 * (a.ext?.notable?.count ?? 0)))
    .slice(0, 8);
  return {
    calls: calls.data ?? [],
    since: first.data?.[0]?.taken_at ?? null,
    scored: scored.count ?? 0,
    close: await withSparks(close.data ?? []),
    evidence: withEvidence,
    discovered: await withSparks(discovered.data ?? []),
  };
}
