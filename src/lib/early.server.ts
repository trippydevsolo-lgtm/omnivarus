// Server-only: the jobs behind the Early Signal — hourly readings, the discovery sweep,
// outside evidence (Hacker News, contributors, notable stargazers) and the score update.
import type { Json } from "@/integrations/supabase/types";
import {
  CALL_MIN_CONFIDENCE,
  CALL_THRESHOLD,
  NO_REPEAT_DAYS,
  NOTABLE_FOLLOWERS,
  computeEarly,
  coverageOf,
  MIN_COVERAGE,
  type EarlyInput,
  WARMUP_DAYS,
  YOUNG_DAYS,
  type Ext,
} from "./early";
import { JOINED_CHECK_LIMIT, JOINED_WITHIN_DAYS, builderMove, joinedConfirmed } from "./builders";
import { firstReading } from "./found-at";
import { usableLogin } from "./people";
import { runQday } from "./qday.server";
import {
  LIST_COLS,
  daysAgo,
  gh,
  isAbortError,
  publicDb,
  confirmGone,
  removeRepos,
  runSweep,
  toRow,
  withSparks,
  type GhRepo,
} from "./radar.server";
import { isPublicRepo } from "./visibility";
import { loadLedgerRows, peekLedgerNow, publishLedgerBackup } from "./calls-ledger.server";
import { LEDGER_PUBLISH_TIMEOUT_MS, withLedgerTimeout } from "./ledger-backup";
import { postDiscordAlerts } from "./discord-alerts.server";
import { watchGithubRateLimit } from "./rate-limit.server";
import { reportError } from "./sentry";
import { ADULT_FILTER } from "./adult";
import { guessSector } from "./sectors";
import {
  batchFlags,
  guardFlags,
  lureFlag,
  mergeHourlyFlags,
  readmeDownload,
  type GuardFlag,
} from "./guard";
import {
  LURE_PRECHECK_AGAIN_MS,
  LURE_PRECHECK_CALL_MS,
  LURE_PRECHECK_MIN_LEFT_MS,
  LURE_PRECHECK_STEP_MS,
  downloadPrecheckPick,
  lurePrecheckPick,
} from "./lure-precheck";
import { flagKey, saveFlags } from "./radar.server";
import { READING_PARTS_COUNT } from "./job-constants";
import {
  budgeted,
  deferEnrich,
  HISTORY_DEADLINE_MS,
  deferQday,
  gradeDue,
  markSoon,
  PRE_MARK_WINDOW_MS,
  readingsCap,
  staleFirst,
  stepsFor,
  unfinished,
} from "./job-plan";

const TICK_URL = "https://omnivarus.dev/api/public/jobs/tick";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

/** Lets one caller through per gap, so overlapping visitors and schedules never double the work. */
async function claim(job: string, gapSeconds: number): Promise<boolean> {
  const { data } = await (await admin()).rpc("claim_job", { job, min_gap_seconds: gapSeconds });
  return data === true;
}

/** When a job last finished, from the same lease table; null when it never has. */
async function lastDone(
  job: string,
  db?: Awaited<ReturnType<typeof admin>>,
): Promise<number | null> {
  const { data } = await (db ?? (await admin()))
    .from("job_state")
    .select("last_run_at")
    .eq("name", job)
    .maybeSingle();
  return data?.last_run_at ? Date.parse(data.last_run_at) : null;
}

/**
 * Before a step claims its lease: if its last run started and never finished, say so in Sentry,
 * so a cut-off run shows up instead of failing silently.
 */
async function warnIfUnfinished(job: string): Promise<void> {
  const db = await admin();
  const [startedAt, doneAt] = await Promise.all([lastDone(job, db), lastDone(`${job}:done`, db)]);
  if (!unfinished(startedAt, doneAt, Date.now())) return;
  reportError(
    new Error(
      `Scheduled step "${job}" did not finish its last run (started ${new Date(startedAt!).toISOString()})`,
    ),
    { runtime: "server", url: TICK_URL, where: `job:${job}` },
  );
}

/** Marks a step finished and logs how long it took. */
async function finished(job: string, startedMs: number): Promise<void> {
  await claim(`${job}:done`, 0);
  console.log(`[job] ${job} done in ${Date.now() - startedMs}ms`);
}

/** The discovery sweep runs once a day, counted from its last finished run. 19.5 h so a tick that
 * lands a few seconds before a 20 h gap still counts as due (25 Dec skipped for that reason). */
export const DISCOVERY_GAP_SECONDS = 19.5 * 3600;
/** A run that was cut off before it finished tries again after this, not a whole day later. */
export const DISCOVERY_RETRY_SECONDS = 55 * 60;
/** Repos saved per database call, so each save stays well inside the statement limit. */
export const DISCOVERY_BATCH = 50;

/** Whether a daily run is due: none has finished yet, or the last one finished a gap ago. */
export function discoveryDue(lastDoneAt: number | null, now: number): boolean {
  return lastDoneAt === null || now - lastDoneAt >= DISCOVERY_GAP_SECONDS * 1000;
}

export function batches<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

type GqlRepo = {
  databaseId: number;
  stargazerCount: number;
  forkCount: number;
  pushedAt: string | null;
  isArchived: boolean;
  isPrivate: boolean;
  nameWithOwner?: string;
};

/** The hourly readings schedule still has this many ticks, one scheduled call each. */
export const READING_PARTS = READING_PARTS_COUNT;
/** No new readings chunk starts after this, counted from the readings step's start. */
export const READINGS_BUDGET_MS = 5000;

/** The UTC hour each day when the readings also cover archived repos. */
export const ARCHIVED_READ_HOUR = 3;
export function includeArchived(now: Date): boolean {
  return now.getUTCHours() === ARCHIVED_READ_HOUR;
}

/** Fresh star and fork counts for the stalest repos, capped at today's eighth, 100 per GitHub request. */
export async function refreshReadings(part: number, minGapSeconds = 50 * 60): Promise<number> {
  if (!(await claim(`readings:${part}`, minGapSeconds))) return 0;
  const startedMs = Date.now();
  const db = await admin();
  const repos: { id: number; owner: string; name: string; fetched_at: string }[] = [];
  // Archived repos are read once a day, so a repo that's deleted, renamed or unarchived doesn't stay frozen.
  const withArchived = includeArchived(new Date());
  for (let from = 0; ; from += 1000) {
    let q = db.from("repos").select("id, owner, name, fetched_at");
    if (!withArchived) q = q.eq("archived", false);
    const { data } = await q.order("id").range(from, from + 999);
    repos.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const fetchedAt = new Map(repos.map((r) => [r.id, Date.parse(r.fetched_at)]));
  const due = staleFirst(repos, fetchedAt).slice(0, readingsCap(repos.length));
  const chunks: (typeof due)[] = [];
  for (let i = 0; i < due.length; i += 100) chunks.push(due.slice(i, i + 100));
  const wentPrivate: number[] = [];
  // Repos GitHub answered nothing for, in a request that otherwise worked.
  const missing: number[] = [];
  // GitHub answers under the current name when a repo moved or was renamed.
  const renamed: { id: number; full_name: string }[] = [];
  const counts = (
    await budgeted(
      chunks,
      10,
      Math.max(0, READINGS_BUDGET_MS - (Date.now() - startedMs)),
      async (chunk) => {
        const query = `{ ${chunk
          .map(
            (r, i) =>
              `r${i}: repository(owner: ${JSON.stringify(r.owner)}, name: ${JSON.stringify(r.name)}) { databaseId nameWithOwner stargazerCount forkCount pushedAt isArchived isPrivate }`,
          )
          .join(" ")} }`;
        const res = await gh<{ data: Record<string, GqlRepo | null> | null }>("/graphql", {
          query,
        });
        return chunk.flatMap((r, i) => {
          const g = res?.data?.[`r${i}`];
          if (res?.data && g === null) missing.push(r.id);
          // A tracked repo that GitHub now marks private is removed, not refreshed.
          if (g && g.databaseId === r.id && g.isPrivate !== false) {
            wentPrivate.push(r.id);
            return [];
          }
          if (
            g &&
            g.databaseId === r.id &&
            g.nameWithOwner &&
            g.nameWithOwner !== `${r.owner}/${r.name}`
          )
            renamed.push({ id: r.id, full_name: g.nameWithOwner });
          // A different id under the same name is a recreated repo; the next sector sweep sorts that out.
          return g && g.databaseId === r.id
            ? [
                {
                  id: r.id,
                  stars: g.stargazerCount,
                  forks: g.forkCount,
                  pushed_at: g.pushedAt,
                  archived: g.isArchived,
                },
              ]
            : [];
        });
      },
    )
  ).flat();
  await removeRepos(wentPrivate, "private");
  await removeRepos(await confirmGone(missing), "gone");
  if (renamed.length > 0) {
    const { error: renameError } = await db.rpc("rename_repos", {
      payload: renamed as unknown as Json,
    });
    if (renameError) console.error("Renaming moved repos failed", renameError.message);
  }
  if (counts.length === 0) return 0;
  const { data, error } = await db.rpc("ingest_counts", { payload: counts as unknown as Json });
  if (error) console.error("Readings refresh failed", error.message);
  return data ?? 0;
}

/**
 * Daily: newly created repos already picking up stars, whether or not any sector sweep would find them.
 * Returns how many new repos it saved, or null when it did no work this tick (not due, or another
 * tick holds the lease), so the tick knows whether discovery used up its time.
 */
export async function discover(): Promise<number | null> {
  // The daily gap counts from the last run that finished. An attempt only holds a short lease,
  // so a run cut off part-way (the scheduler stops waiting after a few seconds) retries within the hour.
  if (!discoveryDue(await lastDone("discovery:done"), Date.now())) return null;
  await warnIfUnfinished("discovery");
  if (!(await claim("discovery", DISCOVERY_RETRY_SECONDS))) return null;
  const queries = [
    `created:>${daysAgo(7)} stars:>40`,
    `created:>${daysAgo(30)} stars:>200 pushed:>${daysAgo(3)}`,
  ];
  const found = (
    await Promise.all(
      queries.map((q) =>
        gh<{ items: GhRepo[] }>(
          `/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=100`,
        ),
      ),
    )
  )
    .flatMap((r) => r?.items ?? [])
    .filter(isPublicRepo);
  const rows = [
    ...new Map(
      found.map((r) => [r.id, toRow(r, guessSector(r.topics ?? [], r.language, r))]),
    ).values(),
  ];
  // An empty answer means GitHub search failed (it always returns new repos): retry next hour.
  if (rows.length === 0) {
    reportError(new Error("Discovery sweep got no results from GitHub search"), {
      runtime: "server",
      url: TICK_URL,
      where: "discovery",
    });
    return 0;
  }
  const db = await admin();
  const ids = rows.map((r) => r.id);
  const { data: known } = await db.from("repos").select("id").in("id", ids);
  const knownIds = new Set((known ?? []).map((k) => k.id));
  let saved = 0;
  let finished = true;
  for (const batch of batches(rows, DISCOVERY_BATCH)) {
    const { error } = await db.rpc("ingest_repos", { payload: batch as unknown as Json });
    if (error) {
      reportError(new Error(`Discovery sweep save failed: ${error.message}`), {
        runtime: "server",
        url: "https://omnivarus.dev/api/public/jobs/tick",
        where: "discovery",
      });
      finished = false;
      break;
    }
    const fresh = batch.map((r) => r.id).filter((id) => !knownIds.has(id));
    // Marked per batch, so a run cut off later still labels what it already saved.
    if (fresh.length > 0) await db.from("repos").update({ found_by: "discovery" }).in("id", fresh);
    saved += fresh.length;
  }
  // Only a run that saved every batch starts the daily gap; anything less retries within the hour.
  if (finished) await claim("discovery:done", 0);
  return saved;
}

type GhEvent = { type: string; actor: { login: string } | null };
type GhCommitLite = {
  commit: { author: { name: string; date: string } | null };
  author: { login: string } | null;
};
type BuilderRow = {
  login: string;
  commits: number;
  first_commit_at: string | null;
  followers: number | null;
  is_owner: boolean;
  move: "started" | "joined" | null;
};
type HnHit = {
  objectID: string;
  title: string | null;
  url: string | null;
  points: number | null;
  num_comments: number | null;
  created_at: string;
};

async function hackerNews(
  fullName: string,
  signal?: AbortSignal,
): Promise<NonNullable<Ext["hn"]> | null> {
  try {
    const res = await fetch(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(`github.com/${fullName}`)}&restrictSearchableAttributes=url&tags=story&hitsPerPage=20`,
      signal ? { signal } : undefined,
    );
    if (!res.ok) {
      console.error(`Hacker News search failed [${res.status}] for ${fullName}`);
      return null;
    }
    const needle = `github.com/${fullName.toLowerCase()}`;
    const hits = ((await res.json()) as { hits: HnHit[] }).hits.filter((h) =>
      (h.url ?? "").toLowerCase().includes(needle),
    );
    const top = [...hits].sort((a, b) => (b.points ?? 0) - (a.points ?? 0))[0];
    return {
      stories: hits.length,
      points: hits.reduce((s, h) => s + (h.points ?? 0), 0),
      comments: hits.reduce((s, h) => s + (h.num_comments ?? 0), 0),
      latest_at:
        hits
          .map((h) => h.created_at)
          .sort()
          .at(-1) ?? null,
      top_id: top?.objectID ?? null,
      top_title: top?.title ? top.title.slice(0, 140) : null,
    };
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw error;
    console.error("Hacker News search failed", error);
    return null;
  }
}

/** Console-only timing so a slow evidence call is visible in the hourly logs. */
async function timedEvidence<T>(repo: string, call: string, work: Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    return await work;
  } finally {
    console.log(`[job] enrich ${repo} ${call} ${Date.now() - started}ms`);
  }
}

async function evidenceFor(
  repo: {
    full_name: string;
    owner: string;
    repo_created_at: string;
  },
  signal?: AbortSignal,
): Promise<{ ext: Ext; builders: BuilderRow[] }> {
  const fullName = repo.full_name;
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [events, commits, hn] = await Promise.all([
    timedEvidence(
      fullName,
      "events",
      gh<GhEvent[]>(`/repos/${fullName}/events?per_page=100`, undefined, signal),
    ),
    timedEvidence(
      fullName,
      "commits",
      gh<GhCommitLite[]>(
        `/repos/${fullName}/commits?since=${since}&per_page=100`,
        undefined,
        signal,
      ),
    ),
    timedEvidence(fullName, "hn", hackerNews(fullName, signal)),
  ]);
  const valid = usableLogin;
  const now = Date.now();

  // Recent stargazers come from the repo's public activity feed.
  const stargazers = events
    ? [
        ...new Set(
          events
            .filter((e) => e.type === "WatchEvent" && valid(e.actor?.login))
            .map((e) => e.actor!.login),
        ),
      ].slice(0, 40)
    : null;

  // New contributors: authors whose first commit in the sample is under two weeks old.
  // Only counted when the sample reaches back further than that, so "first" means something.
  let newContributors: number | null = null;
  let commits7d: number | null = null;
  let reachesBack = false;
  const team = new Map<string, { commits: number; first: number }>();
  if (commits) {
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
      if (c.author && valid(c.author.login)) {
        const seen = team.get(c.author.login);
        team.set(c.author.login, {
          commits: (seen?.commits ?? 0) + 1,
          first: Math.min(seen?.first ?? Infinity, at),
        });
      }
    }
    const cutoff = now - 14 * 86_400_000;
    reachesBack = oldest < cutoff;
    if (commits.length < 100 || oldest < cutoff) {
      newContributors =
        oldest < cutoff ? [...first.values()].filter((at) => at >= cutoff).length : 0;
    }
  }

  // The builders worth storing: the busiest committers plus the owner. One request gets every follower count.
  const busiest = [...team.entries()]
    .sort((x, y) => y[1].commits - x[1].commits)
    .slice(0, 12)
    .map(([login]) => login);
  const people =
    valid(repo.owner) && !busiest.some((l) => l.toLowerCase() === repo.owner.toLowerCase())
      ? [...busiest, repo.owner]
      : busiest;
  const lookups = [...new Set([...(stargazers ?? []), ...people])];
  const followers = new Map<string, number>();
  let looked = false;
  if (lookups.length > 0) {
    const query = `{ ${lookups.map((l, i) => `u${i}: user(login: ${JSON.stringify(l)}) { followers { totalCount } }`).join(" ")} }`;
    const res = await timedEvidence(
      fullName,
      "followers",
      gh<{
        data: Record<string, { followers: { totalCount: number } } | null> | null;
      }>("/graphql", { query }, signal),
    );
    if (res?.data) {
      looked = true;
      lookups.forEach((login, i) => {
        const user = res.data?.[`u${i}`];
        if (user) followers.set(login, user.followers.totalCount);
      });
    }
  }

  let notable: Ext["notable"] = null;
  if (stargazers && stargazers.length === 0) notable = { count: 0, sampled: 0, names: [] };
  else if (stargazers && looked) {
    const big = stargazers
      .map((login) => ({ login, followers: followers.get(login) ?? 0 }))
      .filter((u) => u.followers >= NOTABLE_FOLLOWERS)
      .sort((x, y) => y.followers - x.followers);
    notable = {
      count: big.length,
      sampled: stargazers.length,
      names: big.slice(0, 3).map((u) => u.login),
    };
  }

  const builders: BuilderRow[] = people.map((login) => {
    const seen = team.get(login);
    const isOwner = login.toLowerCase() === repo.owner.toLowerCase();
    const count = followers.get(login) ?? null;
    return {
      login,
      commits: seen?.commits ?? 0,
      first_commit_at: seen ? new Date(seen.first).toISOString() : null,
      followers: count,
      is_owner: isOwner,
      move: builderMove({
        login,
        followers: count,
        isOwner,
        commits: seen?.commits ?? 0,
        firstCommitAt: seen?.first ?? null,
        reachesBack,
        repoCreatedAt: new Date(repo.repo_created_at).getTime(),
        now,
      }),
    };
  });
  // "Joined" only from the 90-day sample can be wrong: someone who committed before it and came back
  // looks new. Ask GitHub once per candidate for any commit by them before the joining window; keep
  // "joined" only when it answers none. No answer (error, timeout) means no move, never a guess.
  const joinedCut = new Date(now - JOINED_WITHIN_DAYS * 86_400_000).toISOString();
  const candidates = builders.filter((b) => b.move === "joined").slice(0, JOINED_CHECK_LIMIT);
  const earlier = await Promise.all(
    candidates.map((b) =>
      timedEvidence(
        fullName,
        "joined-check",
        gh<unknown[]>(
          `/repos/${fullName}/commits?author=${encodeURIComponent(b.login)}&until=${joinedCut}&per_page=1`,
          undefined,
          signal,
        ),
      ).catch(() => null),
    ),
  );
  const confirmed = new Set(
    candidates.filter((_, i) => joinedConfirmed(earlier[i] ?? null)).map((b) => b.login),
  );
  for (const b of builders) {
    if (b.move === "joined" && !confirmed.has(b.login)) b.move = null;
  }
  const moves = commits && looked ? builders.filter((b) => b.move !== null).length : null;
  return {
    ext: { hn, notable, new_contributors: newContributors, commits_7d: commits7d, moves },
    builders,
  };
}

/**
 * Repos looked at per hourly run, and how many at once. All four start together: one repo needs
 * about 1.5 to 2.5 s, so running them in two pairs left the second pair no time inside the 4 s
 * deadline (27 Dec 2026: 0 and 2 of 4 saved after PR #97).
 */
export const ENRICH_LIMIT = 4;
/**
 * Repos join the by-score half of the evidence queue this many days in: one day before warm-up ends,
 * so a repo reaches day 7 with its evidence read instead of waiting hours in line for it.
 */
export const ENRICH_FROM_DAYS = WARMUP_DAYS - 1;
export const ENRICH_WIDTH = 4;
/** Counted from the step's start. The tick answers at 3 s; background work must stay well under 10 s. */
export const ENRICH_BUDGET_MS = 5000;
/**
 * Whole-step deadline from enrich start. Started repos finish or abort by then, so enrich:done
 * lands before about 4.2 s — inside the host's ~5–7 s cutoff.
 */
export const ENRICH_DEADLINE_MS = 4000;
/** Do not start a new repo when less than this remains before the deadline. */
export const ENRICH_MIN_REMAINING_MS = 1000;
/** Hard cap for one repo. A slow lookup is abandoned and that repo is picked again next hour. */
export const ENRICH_REPO_MS = 3000;

/** Milliseconds left before the enrich step deadline. */
export function enrichRemainingMs(startedMs: number, now = Date.now()): number {
  return ENRICH_DEADLINE_MS - (now - startedMs);
}

/** A new repo may start only when at least ENRICH_MIN_REMAINING_MS remains. */
export function enrichCanStart(remainingMs: number): boolean {
  return remainingMs >= ENRICH_MIN_REMAINING_MS;
}

/** Per-repo abort timeout: the hard cap, or less when the step deadline is closer. */
export function enrichRepoTimeoutMs(remainingMs: number): number {
  return Math.min(ENRICH_REPO_MS, Math.max(0, remainingMs));
}

function abortError(): Error {
  return Object.assign(new Error("enrich repo timed out"), { name: "AbortError" });
}

/** Stops waiting when the per-repo signal aborts, even if a fetch ignores the signal. */
function rejectWhenAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    const fail = () => reject(signal.reason instanceof Error ? signal.reason : abortError());
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
  });
}

type EnrichCandidate = {
  id: number;
  full_name: string;
  owner: string;
  repo_created_at: string;
  ext_at: string | null;
  early_days?: number;
  early_score?: number | null;
  momentum?: number;
  stars?: number;
};

const extAtMs = (r: { ext_at: string | null }) => (r.ext_at ? Date.parse(r.ext_at) : -Infinity);

/** Half by Early Signal score once warm-up is over, the rest by momentum; oldest ext_at breaks ties. */
export function enrichPick(
  byScore: EnrichCandidate[],
  byMomentum: EnrichCandidate[],
  limit: number,
): EnrichCandidate[] {
  const scoreSorted = [...byScore].sort((a, b) => {
    const score = (b.early_score ?? -Infinity) - (a.early_score ?? -Infinity);
    return score !== 0 ? score : extAtMs(a) - extAtMs(b);
  });
  const momentumSorted = [...byMomentum].sort((a, b) => {
    const momentum = (b.momentum ?? 0) - (a.momentum ?? 0);
    if (momentum !== 0) return momentum;
    const stars = (b.stars ?? 0) - (a.stars ?? 0);
    return stars !== 0 ? stars : extAtMs(a) - extAtMs(b);
  });
  return [
    ...new Map(
      [...scoreSorted.slice(0, Math.ceil(limit / 2)), ...momentumSorted].map((r) => [r.id, r]),
    ).values(),
  ].slice(0, limit);
}

/** Gathers outside evidence for the most promising repos that have none yet, or whose evidence is 3 days old. */
export async function enrich(limit = ENRICH_LIMIT): Promise<number> {
  const startedMs = Date.now();
  await warnIfUnfinished("enrich");
  if (!(await claim("enrich", 50 * 60))) return 0;
  const db = await admin();
  const stale = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const due = () =>
    db
      .from("repos")
      .select(
        "id, full_name, owner, repo_created_at, ext_at, early_days, early_score, momentum, stars",
      )
      .eq("archived", false)
      .or(`ext_at.is.null,ext_at.lt.${stale}`);
  // Half by score from the last day of warm-up (a call needs evidence, so it is in hand when day 7
  // arrives), the rest by raw momentum.
  // Oldest ext_at only breaks ties, so top candidates are not left waiting weeks.
  const pool = Math.max(limit * 4, 16);
  const [byScore, byMomentum] = await Promise.all([
    due()
      .gte("early_days", ENRICH_FROM_DAYS)
      .order("early_score", { ascending: false, nullsFirst: false })
      .order("ext_at", { ascending: true, nullsFirst: true })
      .limit(pool),
    due()
      .order("momentum", { ascending: false })
      .order("stars", { ascending: false })
      .order("ext_at", { ascending: true, nullsFirst: true })
      .limit(pool),
  ]);
  const data = enrichPick(byScore.data ?? [], byMomentum.data ?? [], limit);
  // All picked repos at once (ENRICH_WIDTH = ENRICH_LIMIT). None start with under 1 s left before
  // the 4 s deadline, and each repo's abort timeout shrinks to the time left, so started work ends
  // by the deadline. The deadline still counts from the step's start, so the warning and pick
  // queries stay inside it and the whole step stays inside the host cutoff.
  // One repo that fails is reported and skipped, so it can't stop the step for the rest.
  // A hang or skip leaves ext_at as-is, so that repo is picked again next hour.
  let completed = 0;
  try {
    const results: (number | null)[] = [];
    let next = 0;
    const worker = async () => {
      while (next < data.length) {
        const left = enrichRemainingMs(startedMs);
        if (!enrichCanStart(left)) break;
        const r = data[next++] as (typeof data)[number];
        try {
          results.push(await enrichOne(db, r, left));
        } catch (error) {
          reportError(error, {
            runtime: "server",
            url: TICK_URL,
            where: `job:enrich:${r.full_name}`,
          });
          results.push(null);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(ENRICH_WIDTH, data.length) }, worker));
    completed = results.filter((id) => id !== null).length;
    return completed;
  } finally {
    // Timeouts and budget skips are a clean stop: mark the step finished so the next hour is not
    // reported as a silent cut-off (Sentry OMNIVARUS-2). Unpicked repos keep their ext_at.
    const skipped = data.length - completed;
    await finished("enrich", startedMs);
    console.log(`[job] enrich done: ${completed} of ${data.length}, skipped ${skipped}`);
    // A finished marker must not hide a run that saved nothing.
    if (data.length > 0 && completed === 0) {
      reportError(new Error(`enrich finished 0 of ${data.length}, all timed out or failed`), {
        runtime: "server",
        url: TICK_URL,
        where: "job:enrich",
      });
    }
  }
}

async function enrichOne(
  db: Awaited<ReturnType<typeof admin>>,
  r: { id: number; full_name: string; owner: string; repo_created_at: string },
  remainingMs: number,
) {
  const started = Date.now();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(abortError()), enrichRepoTimeoutMs(remainingMs));
  const work = evidenceFor(r, ac.signal);
  // If the timeout wins the race, a later abort rejection must not become unhandled.
  void work.catch(() => undefined);
  try {
    const { ext, builders } = await Promise.race([work, rejectWhenAborted(ac.signal)]);
    if (ac.signal.aborted) return null;
    await db
      .from("repos")
      .update({ ext: ext as unknown as Json, ext_at: new Date().toISOString() })
      .eq("id", r.id);
    if (builders.length > 0) {
      const { error } = await db.rpc("store_builders", {
        repo: r.id,
        payload: builders as unknown as Json,
      });
      if (error) console.error("Storing builders failed", error.message);
    }
    return r.id;
  } catch (error) {
    if (ac.signal.aborted || isAbortError(error)) {
      console.log(`[job] enrich ${r.full_name} timed out after ${Date.now() - started}ms`);
      return null;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    console.log(`[job] enrich ${r.full_name} ${Date.now() - started}ms`);
  }
}

type InputRow = {
  id: number;
  stars: number;
  forks: number;
  pushed_at: string | null;
  days: number;
  s1: number | null;
  s7: number | null;
  f1: number | null;
  f7: number | null;
  c7: number | null;
  ext: Ext | null;
};

/** Value at fraction q (0–1) of the sorted list, interpolated like Postgres percentile_cont. */
const quantile = (sorted: number[], q: number): number => {
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (at - lo);
};

/**
 * Where young repos stand on 7-day and 24-hour star and fork growth: the median and the top-10%
 * line. Each band is null until at least 10 young repos have that reading.
 */
export function youngBands(
  rows: Pick<InputRow, "stars" | "forks" | "s1" | "s7" | "f1" | "f7">[],
): NonNullable<EarlyInput["young"]> {
  type Row = (typeof rows)[number];
  const band = (now: (r: Row) => number, then: (r: Row) => number | null, floor: number) => {
    const xs = rows
      .filter((r) => then(r) !== null)
      .map((r) => (now(r) - then(r)!) / Math.max(then(r)!, floor))
      .sort((a, b) => a - b);
    return xs.length >= 10 ? { mid: quantile(xs, 0.5), top: quantile(xs, 0.9) } : null;
  };
  return {
    growth7: band(
      (r) => r.stars,
      (r) => r.s7,
      1,
    ),
    growth1: band(
      (r) => r.stars,
      (r) => r.s1,
      1,
    ),
    // Forks only count from a 7-day reading when it exists, as in earlyParts.
    forks7: band(
      (r) => r.forks,
      (r) => r.f7,
      10,
    ),
    forks1: band(
      (r) => r.forks,
      (r) => (r.f7 === null ? r.f1 : null),
      10,
    ),
  };
}

const daysSince = (iso: string | null | undefined) =>
  iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000) : null;

/** The fresh-account lure check from what is on file, or undefined when the dossier details were never read. */
function storedLure(r: {
  full_name: string;
  homepage: string | null;
  gain_24h: number | null;
  stars: number | null;
  repo_created_at: string | null;
  details: unknown;
}): GuardFlag | null | undefined {
  const d = r.details as {
    owner?: { since?: string } | null;
    commits?: { sampled?: number };
  } | null;
  if (!d || !d.owner?.since || typeof d.commits?.sampled !== "number") return undefined;
  return lureFlag({
    description: null,
    topics: [],
    gain24h: r.gain_24h,
    stars: r.stars,
    ownerAgeDays: daysSince(d.owner.since),
    repoAgeDays: daysSince(r.repo_created_at),
    commits90d: d.commits.sampled,
    homepage: r.homepage,
    fullName: r.full_name,
  });
}

/** Star-spike check from stored details, or undefined when those details were never read. */
function storedSpike(r: {
  gain_24h: number | null;
  details: unknown;
}): GuardFlag | null | undefined {
  const d = r.details as {
    owner?: { since?: string } | null;
    commits?: { sampled?: number };
  } | null;
  if (!d || !d.owner?.since || typeof d.commits?.sampled !== "number") return undefined;
  return (
    guardFlags({
      description: "",
      topics: [],
      gain24h: r.gain_24h,
      ownerAgeDays: daysSince(d.owner.since),
      commits90d: d.commits.sampled,
    }).find((f) => f.id === "activity-spike") ?? null
  );
}

/** How many repos the guard checks at once, and when to stop starting new ones. */
export const GUARD_WIDTH = 4;
/** Counted from the step's start. The tick answers at 3 s; background work must stay well under 10 s. */
export const GUARD_BUDGET_MS = 6000;
/**
 * Guard tick cap from the tick's start. A missing-day publish runs first (at most 4 s), then the
 * guard uses whatever remains of this cap. Leaves ~2 s of the 10 s host window for snapshots.
 */
export const GUARD_TICK_BUDGET_MS = 8000;

/** After a missing-day publish, keep the rest of the tick inside GUARD_TICK_BUDGET_MS. */
export function guardBudgetAfterPublish(elapsedMs: number): number {
  return Math.min(GUARD_BUDGET_MS, Math.max(0, GUARD_TICK_BUDGET_MS - elapsedMs));
}
const GUARD_CHECKED_KEY = "guard_checked";

type GuardRepo = {
  id: number;
  full_name: string;
  description: string | null;
  topics: string[] | null;
  flag_reasons: unknown;
  homepage: string | null;
  gain_24h: number | null;
  stars: number | null;
  repo_created_at: string | null;
  details: unknown;
};

async function loadGuardChecked(
  db: Awaited<ReturnType<typeof admin>>,
): Promise<Map<number, number>> {
  const { data } = await db
    .from("site_settings")
    .select("value")
    .eq("key", GUARD_CHECKED_KEY)
    .maybeSingle();
  const raw = data?.value;
  const map = new Map<number, number>();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return map;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(k);
    if (Number.isFinite(id) && typeof v === "number") map.set(id, v);
  }
  return map;
}

async function saveGuardChecked(
  db: Awaited<ReturnType<typeof admin>>,
  checkedAt: Map<number, number>,
  liveIds: Set<number>,
): Promise<void> {
  const value: Record<string, number> = {};
  for (const [id, at] of checkedAt) if (liveIds.has(id)) value[String(id)] = at;
  await db.from("site_settings").upsert({
    key: GUARD_CHECKED_KEY,
    value: value as never,
    updated_at: new Date().toISOString(),
  });
}

const LURE_PRECHECK_KEY = "lure_prechecked";

/**
 * Reads the owner's account age and the repo's recent commits for the few fresh repos lurePrecheckPick returns,
 * and runs the lure check on them. Every read is cut off after LURE_PRECHECK_CALL_MS, and the whole step after
 * the time left. A repo whose reads failed is tried again next hour; one read cleanly is left for 7 days.
 */
async function lurePrecheck(
  db: Awaited<ReturnType<typeof admin>>,
  repos: GuardRepo[],
  leftMs: number,
): Promise<number> {
  if (leftMs < LURE_PRECHECK_MIN_LEFT_MS) return 0;
  const started = Date.now();
  const { data } = await db
    .from("site_settings")
    .select("value")
    .eq("key", LURE_PRECHECK_KEY)
    .maybeSingle();
  const readAt = new Map<number, number>();
  const raw = data?.value;
  if (raw && typeof raw === "object" && !Array.isArray(raw))
    for (const [k, v] of Object.entries(raw as Record<string, unknown>))
      if (Number.isFinite(Number(k)) && typeof v === "number") readAt.set(Number(k), v);
  const picked = lurePrecheckPick(repos, readAt, Date.now());
  const downloads = downloadPrecheckPick(repos, readAt, Date.now());
  if (picked.length === 0 && downloads.length === 0) return 0;
  const callMs = Math.min(
    LURE_PRECHECK_CALL_MS,
    Math.max(0, leftMs - (Date.now() - started) - 500),
  );
  if (callMs <= 0) return 0;
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const downloadHits = downloads.map(async (r) => {
    try {
      const signal = AbortSignal.timeout(callMs);
      const owner = r.full_name.split("/")[0] ?? "";
      const [tree, readme, user] = await Promise.all([
        gh<{ tree: { path: string; type: string }[] }>(
          `/repos/${r.full_name}/git/trees/HEAD`,
          undefined,
          signal,
        ),
        gh<{ content?: string; encoding?: string }>(
          `/repos/${r.full_name}/readme`,
          undefined,
          signal,
        ),
        gh<{ created_at?: string }>(`/users/${owner}`, undefined, signal),
      ]);
      if (!tree || !Array.isArray(tree.tree)) return 0;
      readAt.set(r.id, Date.now());
      const root = tree.tree.slice(0, 80).map((e) => ({
        path: e.path,
        type: e.type === "tree" ? ("dir" as const) : ("file" as const),
      }));
      const text =
        readme?.content && readme.encoding === "base64"
          ? Buffer.from(readme.content, "base64").toString("utf8").slice(0, 20_000)
          : null;
      if (!readmeDownload(text, root)) return 0;
      const flag = guardFlags({
        description: null,
        topics: [],
        root,
        readmeDownload: true,
        ownerAgeDays: daysSince(user?.created_at),
        repoAgeDays: daysSince(r.repo_created_at),
      }).find((f) => f.id === "root-download");
      if (!flag) return 0;
      const stored = Array.isArray(r.flag_reasons)
        ? (r.flag_reasons as unknown as GuardFlag[])
        : [];
      const merged = mergeHourlyFlags(
        stored,
        { description: r.description, topics: r.topics ?? [] },
        undefined,
        undefined,
      );
      const next = merged.some((f) => f.id === flag.id) ? merged : [...merged, flag];
      await saveFlags(r.id, stored, next, {
        fullName: r.full_name,
        source: "Hourly download precheck (top level and README read for a fresh repo)",
      });
      return 1;
    } catch (error) {
      console.error(`[job] download precheck ${r.full_name} failed`, error);
      return 0;
    }
  });
  const hits = await Promise.all([
    ...downloadHits,
    ...picked.map(async (r) => {
      try {
        const signal = AbortSignal.timeout(callMs);
        const owner = r.full_name.split("/")[0] ?? "";
        const [user, commits] = await Promise.all([
          gh<{ created_at?: string }>(`/users/${owner}`, undefined, signal),
          gh<unknown[]>(
            `/repos/${r.full_name}/commits?since=${since}&per_page=16`,
            undefined,
            signal,
          ),
        ]);
        if (!user?.created_at || !Array.isArray(commits)) return 0;
        readAt.set(r.id, Date.now());
        const lure = lureFlag({
          description: null,
          topics: [],
          gain24h: r.gain_24h,
          stars: r.stars,
          ownerAgeDays: daysSince(user.created_at),
          repoAgeDays: daysSince(r.repo_created_at),
          commits90d: commits.length,
          homepage: r.homepage,
          fullName: r.full_name,
        });
        if (!lure) return 0;
        const stored = Array.isArray(r.flag_reasons)
          ? (r.flag_reasons as unknown as GuardFlag[])
          : [];
        const next = mergeHourlyFlags(
          stored,
          { description: r.description, topics: r.topics ?? [] },
          undefined,
          lure,
        );
        await saveFlags(r.id, stored, next, {
          fullName: r.full_name,
          source: "Hourly lure precheck (owner age and commits read for a fresh repo)",
        });
        return 1;
      } catch (error) {
        console.error(`[job] lure precheck ${r.full_name} failed`, error);
        return 0;
      }
    }),
  ]);
  const now = Date.now();
  const value: Record<string, number> = {};
  for (const [id, at] of readAt) if (now - at < LURE_PRECHECK_AGAIN_MS) value[String(id)] = at;
  await db.from("site_settings").upsert({
    key: LURE_PRECHECK_KEY,
    value: value as never,
    updated_at: new Date().toISOString(),
  });
  const flagged = hits.filter((h) => h === 1).length;
  console.log(
    `[job] lure precheck read ${picked.length} + ${downloads.length} for downloads, flagged ${flagged}, ${Date.now() - started}ms`,
  );
  return flagged;
}

/** Hourly pass of the malware guard: wording in every repo's description and topics, and the fresh-account lure check from stored details. Other deeper flags are kept. */
export async function guardSweep(budgetMs = GUARD_BUDGET_MS): Promise<number | null> {
  await warnIfUnfinished("guard");
  if (!(await claim("guard", 50 * 60))) return null;
  const startedMs = Date.now();
  const db = await admin();
  const repos: GuardRepo[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db
      .from("repos")
      .select(
        "id, full_name, description, topics, flag_reasons, homepage, gain_24h, stars, repo_created_at, details",
      )
      .order("id")
      .range(from, from + 999);
    repos.push(...((data ?? []) as GuardRepo[]));
    if (!data || data.length < 1000) break;
  }
  // First, fresh look-alike lures with no stored details get their owner age and commits read directly.
  // Bounded to LURE_PRECHECK_STEP_MS so the wording pass keeps most of the budget.
  let prechecked = 0;
  try {
    prechecked = await lurePrecheck(
      db,
      repos,
      Math.min(LURE_PRECHECK_STEP_MS, budgetMs - (Date.now() - startedMs)),
    );
  } catch (error) {
    console.error("[job] lure precheck failed", error);
  }
  const checkedAt = await loadGuardChecked(db);
  // Same-day star batches are worked out across the whole catalogue before the per-repo pass.
  const batches = batchFlags(repos, Date.now());
  const ordered = staleFirst(repos, checkedAt);
  const done = await budgeted(
    ordered,
    GUARD_WIDTH,
    Math.max(0, budgetMs - (Date.now() - startedMs)),
    async (r) => {
      const stored = Array.isArray(r.flag_reasons)
        ? (r.flag_reasons as unknown as GuardFlag[])
        : [];
      const lure = storedLure(r);
      const spike = storedSpike(r);
      const next = mergeHourlyFlags(
        stored,
        { description: r.description, topics: r.topics ?? [] },
        spike,
        lure,
        batches.has(r.id) ? batches.get(r.id) : undefined,
      );
      let changed = 0;
      if (flagKey(stored) !== flagKey(next)) {
        await saveFlags(r.id, stored, next, {
          fullName: r.full_name,
          source: "Hourly check (wording, fresh-account lure and same-day star batch)",
        });
        changed = 1;
      }
      checkedAt.set(r.id, Date.now());
      return changed;
    },
  );
  await saveGuardChecked(db, checkedAt, new Set(repos.map((r) => r.id)));
  // A clean budget stop is not a cut-off: mark it finished so the next hour is not reported as a silent failure.
  // staleFirst picks up the rest next hour.
  await finished("guard", startedMs);
  console.log(`[job] guard checked ${done.length}/${repos.length} repos`);
  return done.reduce((n, c) => n + c, 0) + prechecked;
}

/**
 * Takes a star reading for each Call whose mark is minutes away, so its grade uses a reading from
 * just before the mark. Then writes any grade that is due, without rescoring: store_early with no
 * scores only runs its grading part, which takes the last reading at or before each mark. One small
 * read when nothing is near. Discord alerts stay with the hourly scoring run.
 */
export async function gradeCalls(
  now = Date.now(),
): Promise<{ graded: boolean; preMarkReads: number }> {
  const db = await admin();
  const { data, error } = await db
    .from("calls")
    .select("repo_id, called_at, stars_7d, checked_7d_at, stars_30d, checked_30d_at")
    .or("checked_7d_at.is.null,checked_30d_at.is.null")
    .lte("called_at", new Date(now - 7 * 86_400_000 + PRE_MARK_WINDOW_MS).toISOString())
    .limit(500);
  if (error) throw new Error(`Grade check failed: ${error.message}`);
  const rows = data ?? [];
  const preMarkReads = await readBeforeMark(
    rows.filter((c) => markSoon(c, now)).map((c) => c.repo_id),
  );
  if (!gradeDue(rows, now)) return { graded: false, preMarkReads };
  const stored = await db.rpc("store_early", {
    payload: [] as unknown as Json,
    threshold: CALL_THRESHOLD,
    min_conf: CALL_MIN_CONFIDENCE,
  });
  if (stored.error) throw new Error(`Grading failed: ${stored.error.message}`);
  console.log("[job] grade: due marks graded");
  return { graded: true, preMarkReads };
}

/**
 * One GitHub request for the stars of the given repos, saved like any hourly reading (ingest_counts
 * keeps at most one snapshot per repo per 10 minutes). A failed read is logged, never fatal: the
 * grade then falls back to the last ordinary reading before the mark, as before.
 */
async function readBeforeMark(repoIds: number[]): Promise<number> {
  const ids = [...new Set(repoIds)].slice(0, 100);
  if (ids.length === 0) return 0;
  try {
    const db = await admin();
    const { data: repos } = await db.from("repos").select("id, owner, name").in("id", ids);
    if (!repos || repos.length === 0) return 0;
    const query = `{ ${repos
      .map(
        (r, i) =>
          `r${i}: repository(owner: ${JSON.stringify(r.owner)}, name: ${JSON.stringify(r.name)}) { databaseId stargazerCount forkCount pushedAt isArchived }`,
      )
      .join(" ")} }`;
    const res = await gh<{ data: Record<string, GqlRepo | null> | null }>("/graphql", { query });
    const counts = repos.flatMap((r, i) => {
      const g = res?.data?.[`r${i}`];
      return g && g.databaseId === r.id
        ? [
            {
              id: r.id,
              stars: g.stargazerCount,
              forks: g.forkCount,
              pushed_at: g.pushedAt,
              archived: g.isArchived,
            },
          ]
        : [];
    });
    if (counts.length === 0) return 0;
    const { error } = await db.rpc("ingest_counts", { payload: counts as unknown as Json });
    if (error) throw new Error(error.message);
    console.log(`[job] grade: read ${counts.length} Call repo(s) before the mark`);
    return counts.length;
  } catch (e) {
    console.error("Pre-mark reading failed", e instanceof Error ? e.message : e);
    return 0;
  }
}

/** Scores saved per store_early call. */
export const EARLY_BATCH = 250;
/** No new batch starts after this, counted from the step's start, so it ends inside the host's limit. */
export const EARLY_BUDGET_MS = 7000;

/** Recomputes every repo's Early Signal, logs new calls and fills in 7- and 30-day outcomes. */
export async function recompute(): Promise<{ updated: number; calls: number } | null> {
  await warnIfUnfinished("early");
  if (!(await claim("early", 50 * 60))) return null;
  const startedMs = Date.now();
  const db = await admin();
  const { data, error } = await db.rpc("early_inputs");
  if (error) {
    console.error("Early Signal inputs failed", error.message);
    reportError(new Error(`Early Signal inputs failed: ${error.message}`), {
      runtime: "server",
      url: TICK_URL,
      where: "job:early",
    });
    return null;
  }
  const inputsMs = Date.now() - startedMs;
  const now = Date.now();
  // Flagged repos get no score and can never be logged as a call.
  const flagged = new Set<number>();
  for (let from = 0; ; from += 1000) {
    const { data: flaggedRows } = await db
      .from("repos")
      .select("id")
      .eq("flagged", true)
      .order("id")
      .range(from, from + 999);
    for (const r of flaggedRows ?? []) flagged.add(r.id);
    if (!flaggedRows || flaggedRows.length < 1000) break;
  }
  // Young repos are compared with each other: find who is young and the young-repo medians.
  const youngIds = new Set<number>();
  for (let from = 0; ; from += 1000) {
    const { data: ageRows } = await db
      .from("repos")
      .select("id, repo_created_at")
      .gt("repo_created_at", new Date(now - YOUNG_DAYS * 86_400_000).toISOString())
      .order("id")
      .range(from, from + 999);
    for (const r of ageRows ?? []) youngIds.add(r.id);
    if (!ageRows || ageRows.length < 1000) break;
  }
  const rows = (data as unknown as InputRow[]).filter((r) => !flagged.has(r.id));
  const young = youngBands(rows.filter((r) => youngIds.has(r.id)));
  const payload = rows.map((r) => {
    const e = computeEarly({
      stars: r.stars,
      forks: r.forks,
      s1: r.s1,
      s7: r.s7,
      f1: r.f1,
      f7: r.f7,
      days: r.days,
      pushedAt: r.pushed_at,
      commits7d: r.c7,
      ext: r.ext,
      now,
      young: youngIds.has(r.id) ? young : null,
    });
    return {
      id: r.id,
      score: e.score,
      conf: e.conf,
      days: r.days,
      parts: { p: e.parts, f: e.facts },
    };
  });
  const scoredAt = new Map<number, number>();
  for (let from = 0; ; from += 1000) {
    const { data: page } = await db
      .from("repos")
      .select("id, early_at")
      .not("early_at", "is", null)
      .order("id")
      .range(from, from + 999);
    for (const r of page ?? []) scoredAt.set(r.id, Date.parse(r.early_at!));
    if (!page || page.length < 1000) break;
  }
  const scoredMs = Date.now() - startedMs;
  const parts = batches(staleFirst(payload, scoredAt), EARLY_BATCH);
  const totals = { updated: 0, calls: 0 };
  let failed = false;
  const saved = await budgeted(
    parts,
    1,
    Math.max(0, EARLY_BUDGET_MS - (Date.now() - startedMs)),
    async (batch) => {
      if (failed) return false;
      const stored = await db.rpc("store_early", {
        payload: batch as unknown as Json,
        threshold: CALL_THRESHOLD,
        min_conf: CALL_MIN_CONFIDENCE,
      });
      if (stored.error) {
        console.error("Early Signal store failed", stored.error.message);
        reportError(new Error(`Early Signal store failed: ${stored.error.message}`), {
          runtime: "server",
          url: TICK_URL,
          where: "job:early",
        });
        failed = true;
        return false;
      }
      const got = stored.data as unknown as { updated: number; calls: number };
      totals.updated += got.updated ?? 0;
      totals.calls += got.calls ?? 0;
      return true;
    },
  );
  const done = saved.filter(Boolean).length;
  console.log(
    `[job] early inputs ${inputsMs}ms, scored ${scoredMs}ms, stored ${done}/${parts.length} batches of ${EARLY_BATCH} by ${Date.now() - startedMs}ms`,
  );
  if (failed) return null;
  if (done < parts.length) {
    // A clean budget stop is not a cut-off: mark it finished so the next hour is not reported as a silent failure.
    // Discord waits for a full pass, and staleFirst picks up the rest next hour.
    await finished("early", startedMs);
    return null;
  }
  await finished("early", startedMs);
  return totals;
}

/** Everything after a sector sweep. Each step holds its own lease, so calling this often is safe. */
export async function runSignals() {
  // The steps that write whole batches of repos run one after another, never side by side.
  const discovered = (await discover()) ?? 0;
  let readings = 0;
  for (let part = 0; part < READING_PARTS; part += 1) {
    if (stepsFor("readings", part).includes("readings"))
      readings += await refreshReadings(part, 65 * 60); // fallback only: the hourly schedule normally gets there first
  }
  const enriched = await enrich();
  const guarded = await guardSweep();
  const scored = await recompute();
  return { discovered, readings, enriched, guarded, scored };
}

/**
 * One named piece of work for the scheduler. Each tick is its own short run, so the heavy steps are
 * spread over separate ticks (see job-plan.ts) rather than chained in one; a step that throws is
 * reported and the next step still runs.
 */
export async function runJob(job: string, part: number) {
  const result: {
    readings?: number;
    qday?: unknown;
    history?: unknown;
    discovered?: number;
    sweep?: unknown;
    enriched?: number;
    enrichDeferred?: boolean;
    guarded?: number | null;
    scored?: { updated: number; calls: number } | null;
    discord?: unknown;
    rateLimit?: unknown;
    ledger?: unknown;
    guardBudgetMs?: number;
    failed?: string[];
    graded?: boolean;
    preMarkReads?: number;
  } = {};
  const tickStartedMs = Date.now();
  let shrinkGuard = false;
  let discoveryRan = false;
  for (const step of stepsFor(job, part)) {
    try {
      if (step === "grade") {
        const g = await gradeCalls();
        result.graded = g.graded;
        result.preMarkReads = g.preMarkReads;
      } else if (step === "readings") result.readings = await refreshReadings(part);
      else if (step === "qday") {
        if (deferQday(result.history)) {
          result.qday = { status: "deferred" };
          continue;
        }
        // Start and finish markers, so a scan cut off mid-run is reported on the next tick.
        await warnIfUnfinished("qday");
        await claim("qday", 0);
        const startedMs = Date.now();
        result.qday = await runQday();
        await finished("qday", startedMs);
      } else if (step === "history") {
        const { recordSectorDay } = await import("./sector-history.server");
        result.history = await recordSectorDay(tickStartedMs + HISTORY_DEADLINE_MS);
      } else if (step === "discovery") {
        const discovered = await discover();
        result.discovered = discovered ?? 0;
        discoveryRan = discovered !== null;
      } else if (step === "sweep") result.sweep = await runSweep();
      else if (step === "enrich") {
        // Discovery and enrich don't fit in one tick: on 29 Dec 10:25 enrich started after the
        // daily discovery run and was cut off. Enrich runs every hour, so it waits for the next one.
        if (deferEnrich(discoveryRan)) result.enrichDeferred = true;
        else result.enriched = await enrich();
      } else if (step === "guard") {
        const budgetMs = shrinkGuard
          ? guardBudgetAfterPublish(Date.now() - tickStartedMs)
          : GUARD_BUDGET_MS;
        result.guardBudgetMs = budgetMs;
        result.guarded = await guardSweep(budgetMs);
      } else if (step === "ledger") {
        const ledger = await runLedgerBackup();
        result.ledger = ledger;
        shrinkGuard = "path" in ledger;
      } else if (step === "early") {
        const scored = await recompute();
        result.scored = scored;
        // Only after a real scoring run (it holds a 50-minute lease), so alerts go out at most hourly.
        result.discord = scored ? await postDiscordAlerts() : null;
      }
    } catch (error) {
      reportError(error, { runtime: "server", url: TICK_URL, where: `job:${step}` });
      (result.failed ??= []).push(step);
      if (step === "ledger") shrinkGuard = true;
    }
  }
  if (job === "signals") result.rateLimit = await watchGithubRateLimit();
  return result;
}

/**
 * Cheap check first. A recorded day or a time before 02:00 returns at once. Only a missing day
 * publishes, and that publish is cut off after LEDGER_PUBLISH_TIMEOUT_MS so the guard still runs.
 */
async function runLedgerBackup() {
  const peek = await peekLedgerNow();
  if (peek.status !== "missing") return peek;
  return await withLedgerTimeout(publishLedgerBackup(), LEDGER_PUBLISH_TIMEOUT_MS);
}

const CALL_COLS =
  "id, repo_id, full_name, called_at, score, confidence, stars_at_call, stars_7d, stars_30d, checked_7d_at, checked_30d_at" as const;

/** The public track record, plus what there is to show while scores warm up. */
export async function loadCalls() {
  const db = publicDb();
  // The top of the ranking now lives on the Call board (loadCallBoard), one page at a time.
  const [calls, first, evidence, scored, ledger, nearest] = await Promise.all([
    db
      .from("calls")
      .select(CALL_COLS)
      // Same order as /calls/<n>: time, then id for Calls made at the same reading.
      .order("called_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200),
    db.from("repo_snapshots").select("taken_at").order("taken_at", { ascending: true }).limit(1),
    db
      .from("repos")
      .select(`${LIST_COLS}, ext`)
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .eq("not_featured", false)
      .not("ext", "is", null)
      .order("ext_at", { ascending: false })
      .limit(60),
    db
      .from("repos")
      .select("id", { count: "exact", head: true })
      // Same filters as the Call board, so the two counts always agree.
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .eq("not_featured", false)
      .gte("early_days", 7)
      .not("early_score", "is", null),
    loadLedgerRows(),
    // Repos already scoring over the line that are still short of their own 7 days of readings:
    // the likeliest first Calls. Shown as "closest to qualifying", never as a prediction.
    db
      .from("repos")
      .select("full_name, owner, name, early_score, early_conf, early_days")
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .eq("not_featured", false)
      .gte("early_score", CALL_THRESHOLD)
      .lt("early_days", 7)
      .order("early_days", { ascending: false })
      .limit(5),
  ]);
  const withEvidence = (evidence.data ?? [])
    .map(({ ext, ...repo }) => ({ repo, ext: ext as Ext | null }))
    .filter((e) => (e.ext?.hn?.points ?? 0) > 0 || (e.ext?.notable?.count ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.ext?.hn?.points ?? 0) +
        100 * (b.ext?.notable?.count ?? 0) -
        ((a.ext?.hn?.points ?? 0) + 100 * (a.ext?.notable?.count ?? 0)),
    )
    .slice(0, 8);
  // Stars right now for each called repo, so an ungraded call can show how it's doing so far.
  const callRows = calls.data ?? [];
  const ids = [...new Set(callRows.map((c) => c.repo_id))];
  const live = ids.length
    ? await db.from("repos").select("id, stars, early_score, fetched_at").in("id", ids)
    : {
        data: [] as {
          id: number;
          stars: number;
          early_score: number | null;
          fetched_at: string;
        }[],
      };
  const starsNow = new Map((live.data ?? []).map((r) => [r.id, r.stars]));
  // When those stars were read, shown beside Stars now so the number is never undated.
  const starsNowAt = new Map((live.data ?? []).map((r) => [r.id, r.fetched_at]));
  // Today's Early Signal, shown beside the score at the call. Display only: it never grades a call.
  const scoreNow = new Map((live.data ?? []).map((r) => [r.id, r.early_score]));
  return {
    calls: callRows.map((c) => ({
      ...c,
      stars_now: starsNow.get(c.repo_id) ?? null,
      stars_now_at: starsNowAt.get(c.repo_id) ?? null,
      score_now: scoreNow.get(c.repo_id) ?? null,
    })),
    since: first.data?.[0]?.taken_at ?? null,
    scored: scored.count ?? 0,
    evidence: withEvidence,
    // Only repos whose score already rests on at least half the formula: a day-one score built
    // on one part (often 100) is not "close" to anything.
    nearest: (nearest.data ?? []).filter(
      (r) => coverageOf(r.early_conf ?? 0, r.early_days ?? 0) >= MIN_COVERAGE - 0.015,
    ),
    ledger,
  };
}

/** One Call by its number (Call #1 is the first ever made), with the repo's stars right now. */
export async function loadCall(n: number) {
  const db = publicDb();
  const [row, total] = await Promise.all([
    db
      .from("calls")
      .select(`${CALL_COLS}, reasons`)
      .order("called_at", { ascending: true })
      .order("id", { ascending: true })
      .range(n - 1, n - 1),
    db.from("calls").select("id", { count: "exact", head: true }),
  ]);
  if (row.error || total.error) throw new Error("Call unavailable");
  const c = row.data?.[0];
  if (!c) return { call: null, n, total: total.count ?? 0 };
  const live = await db.from("repos").select("stars, fetched_at").eq("id", c.repo_id).maybeSingle();
  if (live.error) throw new Error("Call unavailable");
  return {
    call: {
      ...c,
      stars_now: live.data?.stars ?? null,
      stars_now_at: live.data?.fetched_at ?? null,
    },
    n,
    total: total.count ?? 0,
  };
}

export const BOARD_SIZE = 25;
export type BoardView = "all" | "near" | "over";
export type BoardInput = { page: number; sector: string; q: string; view: BoardView };

/** Every repo past warm-up, ranked by Early Signal: the full Call board, one page at a time. */
export async function loadCallBoard(input: BoardInput) {
  const db = publicDb();
  const size = BOARD_SIZE;
  let q = db
    .from("repos")
    .select(LIST_COLS, { count: "exact" })
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics)
    // Tools built to get around AI safety or software protection are never featured (0058).
    .eq("not_featured", false)
    .gte("early_days", 7)
    .not("early_score", "is", null);
  if (input.sector) q = q.eq("sector", input.sector);
  if (input.q) q = q.ilike("full_name", `%${input.q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`);
  if (input.view === "near") q = q.gte("early_score", CALL_THRESHOLD - 10);
  if (input.view === "over") q = q.gte("early_score", CALL_THRESHOLD);
  // Repos called in the last 30 days can't be called again yet: they are listed in Already called
  // above the board instead, so they never take a candidate's place or count.
  const recent = await db
    .from("calls")
    .select("repo_id")
    .gte("called_at", new Date(Date.now() - NO_REPEAT_DAYS * 86_400_000).toISOString());
  if (recent.error) throw new Error("Call board unavailable");
  const held = [...new Set((recent.data ?? []).map((c) => c.repo_id as number))];
  if (held.length) q = q.not("id", "in", `(${held.join(",")})`);
  const page = Math.min(2000, Math.max(1, input.page));
  const from = (page - 1) * size;
  const res = await q
    .order("early_score", { ascending: false, nullsFirst: false })
    .order("early_conf", { ascending: false, nullsFirst: false })
    .order("stars", { ascending: false })
    .order("id")
    .range(from, from + size - 1);
  if (res.error) {
    // Asking past the last page returns an error from PostgREST: answer with an empty page.
    if (res.error.code === "PGRST103") return { rows: [], total: 0, page, size };
    throw new Error("Call board unavailable");
  }
  return { rows: res.data ?? [], total: res.count ?? 0, page, size };
}

export const FINDS_SIZE = 20;

/** Every repo the discovery sweep found, newest find first, one page at a time. A find's date is its
 * first reading: the time of its latest score minus the days of readings behind that score, so it
 * is accurate to the hourly reading. A repo found but not scored yet falls back to its last fetch. */
export async function loadSweepFinds(input: { page: number; oldest?: boolean }) {
  const db = publicDb();
  const all = await db
    .from("repos")
    .select("id, early_at, early_days, fetched_at")
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics)
    .eq("found_by", "discovery")
    .range(0, 4999);
  if (all.error) throw new Error("Sweep finds unavailable");
  const found = (all.data ?? [])
    .map((r) => {
      const base = r.early_at ?? r.fetched_at;
      const t = base ? new Date(base).getTime() - (r.early_days ?? 0) * 86_400_000 : 0;
      return { id: r.id as number, t };
    })
    .sort((a, b) => b.t - a.t || b.id - a.id);
  if (input.oldest) found.reverse();
  const total = found.length;
  const pages = Math.max(1, Math.ceil(total / FINDS_SIZE));
  const page = Math.min(pages, Math.max(1, input.page));
  const slice = found.slice((page - 1) * FINDS_SIZE, page * FINDS_SIZE);
  if (slice.length === 0) return { rows: [], total, page, size: FINDS_SIZE };
  const rows = await db
    .from("repos")
    .select(LIST_COLS)
    .in(
      "id",
      slice.map((f) => f.id),
    );
  if (rows.error) throw new Error("Sweep finds unavailable");
  const byId = new Map((rows.data ?? []).map((r) => [r.id, r]));
  // Oldest star reading per repo on this page, for "found at X stars" (display only).
  const oldest = await Promise.all(
    slice.map((f) =>
      db
        .from("repo_snapshots")
        .select("taken_at, stars")
        .eq("repo_id", f.id)
        .order("taken_at", { ascending: true })
        .limit(1)
        .maybeSingle()
        .then((r) => [f.id, r.data] as const),
    ),
  );
  const first = new Map(oldest.map(([id, r]) => [id, firstReading(r)]));
  return {
    rows: slice.flatMap((f) => {
      const r = byId.get(f.id);
      return r
        ? [
            {
              ...r,
              found_at: f.t > 0 ? new Date(f.t).toISOString() : null,
              found_stars: first.get(f.id)?.stars ?? null,
            },
          ]
        : [];
    }),
    total,
    page,
    size: FINDS_SIZE,
  };
}
