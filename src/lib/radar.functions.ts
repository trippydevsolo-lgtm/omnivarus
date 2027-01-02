import { pickLandingScan, type LandingScan } from "./landing-scan";
import { createServerFn } from "@tanstack/react-start";
import { sectorActivity, type ActivityInput } from "./sector-activity";
import { sectorBreadth, type BreadthInput } from "./sector-breadth";
import { sectorNewcomers, type NewcomerInput } from "./sector-newcomers";
import { sectorBuilders, type BuilderRow } from "./sector-builders";
import { CALLS_CACHE_MS, NotCached, pageCache } from "./memo-cache";
import { mark, timed } from "./server-timing";
import { snapshotGet } from "./page-snapshots.server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { allowRepoAdd } from "./repo-add-limit";
import { sweepIsDue } from "./sweep-gate";

import { WARMUP_DAYS, earlyView, hitRecord } from "./early";
import { rankByEarlySignal } from "./landing-fx";
import { callTags, first30dGrade } from "./landing-top";
import { latestGraded } from "./landing-news";
import { loadCall, loadCallBoard, loadSweepFinds, loadCalls, runSignals } from "./early.server";
import { loadBuilder } from "./builders.server";
import {
  authorsPage,
  packAuthors,
  rankAuthors,
  unpackAuthors,
  type AuthorRepoRow,
} from "./builders";
import { LIST_COLS, SEED_STEPS, loadRepo, publicDb, runSweep, withSparks } from "./radar.server";
import { ADULT_FILTER } from "./adult";
import type { SafeDetails } from "./landing-safe";
import { OWNER_QUERY_MIN, ownerMatches, ownerQuery, type OwnerRepoIn } from "./owner-search";
import { effectiveAsc, type VoteActivity } from "./sort-availability";
import { SECTOR_NAMES } from "./sectors";
import { sectorHeat, unsortedCount, type HeatInput, type SectorHeatData } from "./sector-heat";
import { median, sectorIntel, type IntelInput, type SectorIntelData } from "./sector-intel";
import {
  HISTORY_DAYS,
  sectorTrend,
  utcDay,
  type SectorDayRow,
  type SectorTrend,
} from "./sector-history";

export type Overview = {
  repos: number;
  stars: number;
  measured: number;
  fresh: number;
  sectors: { sector: string; count: number; momentum: number }[];
  languages: { language: string; count: number }[];
  licenses: { license: string; count: number }[];
  state: { refreshed_at: string | null; status: string; step: number; github_calls: number };
  seedSteps: number;
};

export type SignalCounts = {
  total: number;
  breakout: number;
  climbing: number;
  steady: number;
  cooling: number;
};

/** Label counts across every tracked repo, counted in the database with the badge rules. */
export const getSignalCounts = createServerFn({ method: "GET" }).handler(
  async (): Promise<SignalCounts | null> => {
    try {
      return await pageCache.get("signal-counts", async () => {
        const { data, error } = await publicDb().rpc("signal_counts");
        if (error) throw new NotCached(error.message);
        return data as unknown as SignalCounts;
      });
    } catch {
      return null;
    }
  },
);

export async function loadOverview() {
  const db = publicDb();
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [overview, signals, top, fresh, calls, first, earlyRows] = await Promise.all([
    db.rpc("radar_overview"),
    db.rpc("signal_counts"),
    db
      .from("repos")
      .select(LIST_COLS)
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .eq("not_featured", false)
      .order("momentum", { ascending: false })
      .order("stars", { ascending: false })
      .limit(48),
    db
      .from("repos")
      .select(LIST_COLS)
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .eq("not_featured", false)
      .gt("repo_created_at", monthAgo)
      .order("stars", { ascending: false })
      .limit(6),
    db
      .from("calls")
      .select(
        "id, full_name, called_at, stars_at_call, stars_7d, stars_30d, checked_7d_at, checked_30d_at",
      )
      // Same order as /calls/<n>: time, then id for Calls made at the same reading.
      .order("called_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1000),
    db.from("repo_snapshots").select("taken_at").order("taken_at", { ascending: true }).limit(1),
    // Top 5 right now: the first rows of the Call board itself (same filters and order), so a repo
    // called in the last 30 days is left out here too and shows in Called it right below instead.
    loadCallBoard({ ...BOARD_DEFAULT_INPUT }).catch(() => null),
  ]);
  if (overview.error) throw new Error("Catalogue unavailable");
  const earlyPick = earlyRows ? earlyRows.rows.slice(0, 5) : null;
  // One bulk spark read for both lists, rather than two successive round trips before SSR.
  const topRows = top.data ?? [];
  const freshRows = fresh.data ?? [];
  const [sparked, example, scan] = await Promise.all([
    withSparks([...topRows, ...freshRows, ...(earlyPick ?? [])]),
    landingExample(topRows),
    landingScan().catch(() => null),
  ]);
  const early = earlyPick ? sparked.slice(topRows.length + freshRows.length) : null;
  return {
    overview: {
      ...(overview.data as unknown as Omit<Overview, "seedSteps">),
      seedSteps: SEED_STEPS,
    },
    top: sparked.slice(0, topRows.length),
    fresh: sparked.slice(topRows.length, topRows.length + freshRows.length),
    early,
    earlyCalls: callTags(
      calls.data ?? [],
      (early ?? rankByEarlySignal(topRows)).map((r) => r.full_name),
    ),
    signals: signals.error ? null : (signals.data as unknown as SignalCounts),
    record: hitRecord(calls.data ?? []),
    // When the first 30-day grade lands (ms), for the Calls feature tile; null once one is graded.
    first30: first30dGrade(calls.data ?? []),
    news: latestGraded(calls.data ?? []),
    since: first.data?.[0]?.taken_at ?? null,
    example,
    // The newest stored post-quantum scan for the "Test the cryptography" tile; null when none fits.
    scan,
  };
}

/**
 * The newest stored post-quantum scans, kept to repos the radar itself would show (same flag, adult
 * and Not featured filters as the top list). Two small reads. Display only.
 */
async function landingScan(): Promise<LandingScan | null> {
  const db = publicDb();
  const { data } = await db
    .from("pq_scans")
    .select(
      "repo_id, full_name, score, scanned_at, families:result->families, pqc:result->pqc, codeSearched:result->codeSearched",
    )
    .order("scanned_at", { ascending: false })
    .limit(12);
  const rows = (data ?? []) as unknown as Parameters<typeof pickLandingScan>[0];
  if (rows.length === 0) return null;
  const { data: ok } = await db
    .from("repos")
    .select("id")
    .in(
      "id",
      rows.map((r) => r.repo_id),
    )
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics)
    .eq("not_featured", false);
  return pickLandingScan(rows, new Set((ok ?? []).map((r) => Number(r.id))));
}

/** Days of readings a repo needs before the landing shows it as the example dossier. */
const EXAMPLE_MIN_DAYS = 7;

/**
 * The landing dossier chapter's example: the loudest repo after the leader that is past its 7-day
 * warm-up, so the example shows full data rather than a day-old spike, with its stored file checks
 * for "Is it safe?". One small read of one row. Display only: never an input to any score.
 */
async function landingExample(
  rows: { id: number; early_days: number | null }[],
): Promise<{ id: number; details: SafeDetails | null } | null> {
  const pick = rows.slice(1).find((r) => (r.early_days ?? 0) >= EXAMPLE_MIN_DAYS) ?? rows[1];
  if (!pick) return null;
  const { data } = await publicDb()
    .from("repos")
    .select(
      "policy:details->securityPolicy, policyOrg:details->securityPolicyOrg, dependabot:details->dependabot, root:details->root",
    )
    .eq("id", pick.id)
    .maybeSingle();
  const d = data as unknown as {
    policy: boolean | null;
    policyOrg: boolean | null;
    dependabot: boolean | null;
    root: SafeDetails["root"] | null;
  } | null;
  if (!d || d.policy === null || d.dependabot === null) return { id: pick.id, details: null };
  return {
    id: pick.id,
    details: {
      securityPolicy: d.policy,
      securityPolicyOrg: d.policyOrg ?? false,
      dependabot: d.dependabot,
      root: d.root ?? [],
    },
  };
}

// Reuse only a completed public result for 90 seconds (readings land hourly; live pings refetch). A pending promise must never cross
// requests: Workers cannot perform another request's I/O if its original request has ended.
const OVERVIEW_TTL_MS = 90_000;
// v2 (2 Jan 2027): adds the feature tiles' stored scan and the graded Call's star counts.
export const OVERVIEW_SNAPSHOT_KEY = "overview:v2";
/** A saved Homepage or Builders answer older than this is rebuilt by the visitor; the tick refreshes them every few minutes. */
const SNAPSHOT_MAX_AGE_MS = 10 * 60 * 1000;
let overviewCache: { at: number; value: Awaited<ReturnType<typeof loadOverview>> } | null = null;

export const getOverview = createServerFn({ method: "GET" }).handler(async () => {
  const now = Date.now();
  if (overviewCache && now - overviewCache.at <= OVERVIEW_TTL_MS) {
    mark("mem", 0, "overview");
    return overviewCache.value;
  }
  // Saved in the database by the hourly tick; this instance then keeps it 90 seconds too.
  const value = await snapshotGet(OVERVIEW_SNAPSHOT_KEY, SNAPSHOT_MAX_AGE_MS, loadOverview);
  overviewCache = { at: Date.now(), value };
  return value;
});

const SORTS = [
  "momentum",
  "stars",
  "forks",
  "v1h",
  "v24h",
  "v7d",
  "stars_per_day",
  "repo_created_at",
] as const;

/** Screener sort by signed-in watch total. Display ordering only: never an input to any signal. */
const WATCHED_SORT = "watched";

/** Screener sorts by 7-day community vote totals. Display ordering only: never an input to any score. */
const SIGNAL_SORTS: Record<string, "boost" | "prod" | "docs"> = {
  sig_boost: "boost",
  sig_prod: "prod",
  sig_docs: "docs",
};

/**
 * The top watch and vote totals across all shown repos, so the Screener can switch off a vote sort
 * nobody has voted on yet. Totals only; who voted never leaves the database. Cached like a page.
 */
export const VOTE_ACTIVITY_SNAPSHOT_KEY = "vote-activity:v1";

/** Reads the four top totals live. Saved in `page_snapshots` for 10 minutes by getVoteActivity. */
export async function loadVoteActivity(): Promise<NonNullable<VoteActivity>> {
  const db = publicDb();
  const args = {
    p_like: "",
    p_sector: "",
    p_lang: "",
    p_flagged: false,
    p_adult: false,
    p_asc: false,
    p_limit: 1,
    p_offset: 0,
  };
  const [watched, boost, prod, docs] = await Promise.all([
    db.rpc("screener_most_watched", args),
    db.rpc("screener_signal_sort", { ...args, p_kind: "boost" }),
    db.rpc("screener_signal_sort", { ...args, p_kind: "prod" }),
    db.rpc("screener_signal_sort", { ...args, p_kind: "docs" }),
  ]);
  const err = watched.error ?? boost.error ?? prod.error ?? docs.error;
  if (err) throw new NotCached(err.message);
  return {
    watched: Number(watched.data?.[0]?.watchers ?? 0),
    sig_boost: Number(boost.data?.[0]?.votes ?? 0),
    sig_prod: Number(prod.data?.[0]?.votes ?? 0),
    sig_docs: Number(docs.data?.[0]?.votes ?? 0),
  };
}

export const getVoteActivity = createServerFn({ method: "GET" }).handler(
  async (): Promise<VoteActivity> => {
    try {
      // Shared by every server instance through page_snapshots, then kept in memory 2 minutes.
      return await pageCache.get("vote-activity", () =>
        snapshotGet(VOTE_ACTIVITY_SNAPSHOT_KEY, SNAPSHOT_MAX_AGE_MS, loadVoteActivity),
      );
    } catch {
      return null;
    }
  },
);

// Built on first use, not at load: a zod schema made at load time keeps zod in the browser's
// shared script even though only the server runs these rules.
const makeListInput = () =>
  z.object({
    q: z.string().max(80).default(""),
    sector: z.string().max(40).default(""),
    lang: z.string().max(40).default(""),
    sort: z.string().max(20).default("momentum"),
    asc: z.boolean().default(false),
    page: z.number().int().default(1),
    size: z.number().int().default(25),
    /** Flagged repos are left out unless the visitor asks for them. */
    flagged: z.boolean().default(false),
    /** Adult-content repos are left out unless the visitor asks for them. */
    adult: z.boolean().default(false),
  });
let listInputCache: ReturnType<typeof makeListInput> | undefined;
const listInput = () => (listInputCache ??= makeListInput());
type ListInput = z.infer<ReturnType<typeof makeListInput>>;

/**
 * First pages of the Screener with no search, sector, language or extra filter: the views most
 * visitors open. They are saved in `page_snapshots` (shared by every server instance, 10 minutes)
 * because in-memory caches rarely hit on this host. Other views are built live as before.
 */
export function screenerSnapshotKey(data: ListInput): string | null {
  if (data.q || data.sector || data.lang || data.flagged || data.adult || data.page !== 1)
    return null;
  if (
    !(SORTS as readonly string[]).includes(data.sort) &&
    !(data.sort in SIGNAL_SORTS) &&
    data.sort !== WATCHED_SORT
  )
    return null;
  return `screener:v1:${data.sort}:${data.asc ? "asc" : "desc"}:${data.size}`;
}
/**
 * The Screener's default input, written out rather than `listInput().parse({})` at load time so zod stays out of
 * the browser: that call ran at load time and kept zod in the script every page shares.
 */
export const SCREENER_DEFAULT_INPUT: ListInput = {
  q: "",
  sector: "",
  lang: "",
  sort: "momentum",
  asc: false,
  page: 1,
  size: 25,
  flagged: false,
  adult: false,
};

export const listRepos = createServerFn({ method: "GET" })
  .inputValidator((d) => listInput().parse(d))
  .handler(async ({ data }) => {
    // Same filters, same page: one read per server instance every 2 minutes. Failures aren't kept.
    try {
      return await pageCache.get(`list:${JSON.stringify(data)}`, () =>
        screenerSnapshotKey(data)
          ? snapshotGet(screenerSnapshotKey(data)!, SNAPSHOT_MAX_AGE_MS, () => loadList(data))
          : loadList(data),
      );
    } catch (e) {
      if (!(e instanceof NotCached)) console.error(e);
      const size = Math.min(50, Math.max(1, data.size));
      const page = Math.min(400, Math.max(1, data.page));
      return { rows: [], total: 0, page, size };
    }
  });

export async function loadList(data: ListInput) {
  {
    const size = Math.min(50, Math.max(1, data.size));
    const page = Math.min(400, Math.max(1, data.page));
    const sort = SORTS.find((s) => s === data.sort) ?? "momentum";
    let query = publicDb().from("repos").select(LIST_COLS, { count: "exact" });
    const q = data.q.replace(/[^\p{L}\p{N} ./_-]/gu, "").trim();
    const like = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : "";
    const signalKind = SIGNAL_SORTS[data.sort];
    let ids: number[] | null = null;
    let rankedTotal = 0;
    if (data.sort === WATCHED_SORT || signalKind) {
      // Most watched and the community sorts: the database orders by the public total and returns
      // ids and totals only. Who watched or voted never leaves it.
      const db = publicDb();
      const args = {
        p_like: like,
        p_sector: data.sector,
        p_lang: data.lang,
        p_flagged: data.flagged,
        p_adult: data.adult,
        p_asc: effectiveAsc(data.sort, data.asc),
        p_limit: size,
        p_offset: (page - 1) * size,
      };
      const ranked = signalKind
        ? await db.rpc("screener_signal_sort", { ...args, p_kind: signalKind })
        : await db.rpc("screener_most_watched", args);
      if (ranked.error) {
        console.error(ranked.error);
        // A community sort the database can't run yet falls back to momentum below, not an empty list.
        if (!signalKind) throw new NotCached("most watched");
      } else {
        ids = ranked.data.map((r) => r.id);
        rankedTotal = Number(ranked.data[0]?.total ?? 0);
      }
    }
    if (ids) {
      const db = publicDb();
      const found = ids.length
        ? await db.from("repos").select(LIST_COLS).in("id", ids)
        : { data: [] };
      const order = new Map(ids.map((id, i) => [id, i] as const));
      const rows = [...(found.data ?? [])].sort(
        (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
      );
      return {
        rows: await withSparks(rows),
        total: rankedTotal,
        page,
        size,
      };
    }
    if (q) {
      query = query.or(`full_name.ilike."${like}",description.ilike."${like}"`);
    }
    if (data.sector) query = query.eq("sector", data.sector);
    if (data.lang) query = query.eq("language", data.lang);
    if (!data.flagged) query = query.eq("flagged", false);
    if (!data.adult)
      query = query
        .not("full_name", "imatch", ADULT_FILTER.name)
        .or(ADULT_FILTER.description)
        .not("topics", "ov", ADULT_FILTER.topics);
    const {
      data: rows,
      count,
      error,
    } = await query
      .order(sort, { ascending: data.asc })
      .order("stars", { ascending: false })
      .order("id")
      .range((page - 1) * size, page * size - 1);
    if (error) {
      console.error(error);
      throw new NotCached(error.message);
    }
    return { rows: await withSparks(rows ?? []), total: count ?? 0, page, size };
  }
}

// Built on first use, not at load: a zod schema made at load time keeps zod in the browser's
// shared script even though only the server runs these rules.
const makeRepoInput = () => z.object({ owner: z.string().max(100), name: z.string().max(100) });
let repoInputCache: ReturnType<typeof makeRepoInput> | undefined;
const repoInput = () => (repoInputCache ??= makeRepoInput());
type RepoInput = z.infer<ReturnType<typeof makeRepoInput>>;

export const getRepo = createServerFn({ method: "GET" })
  .inputValidator((d) => repoInput().parse(d))
  .handler(async ({ data }) =>
    pageCache.get(`repo:${data.owner.toLowerCase()}/${data.name.toLowerCase()}`, () =>
      loadRepo(data.owner, data.name),
    ),
  );

const allowAdd = allowRepoAdd;

/**
 * Adds a public repository Omnivarus doesn't track yet: looks it up on GitHub, stores it and
 * returns its current name. Signed-in only, and rate limited per account.
 */
export const addRepo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => repoInput().parse(d))
  .handler(async ({ data, context }) => {
    if (!allowAdd(context.userId)) return { status: "limited" as const };
    const repo = await loadRepo(data.owner, data.name, { addUnknown: true });
    if (!repo) return { status: "not_found" as const };
    // The page cache may still hold "not on file" for this name, or the old name.
    for (const n of [`${data.owner}/${data.name}`, repo.full_name])
      pageCache.forget(`repo:${n.toLowerCase()}`);
    return { status: "added" as const, owner: repo.owner, name: repo.name };
  });

export const getReposByNames = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ names: z.array(z.string().max(210)).max(60) }).parse(d))
  .handler(async ({ data }) => {
    if (data.names.length === 0) return [];
    const db = publicDb();
    const { data: found } = await db
      .from("repos")
      .select(LIST_COLS)
      .in("full_name", data.names)
      .order("momentum", { ascending: false });
    const rows = found ?? [];
    // Names saved before a repo moved or was renamed on GitHub still lead to it.
    const have = new Set(rows.map((r) => r.full_name.toLowerCase()));
    const missing = data.names.filter((n) => !have.has(n.toLowerCase()));
    const savedAs = new Map<number, string[]>();
    if (missing.length > 0) {
      const { data: aliases } = await db
        .from("repo_aliases")
        .select("old_name, repo_id")
        .in(
          "old_name",
          missing.map((n) => n.toLowerCase()),
        );
      for (const a of aliases ?? []) {
        const original = missing.find((n) => n.toLowerCase() === a.old_name);
        if (original) savedAs.set(a.repo_id, [...(savedAs.get(a.repo_id) ?? []), original]);
      }
      const extra = [...savedAs.keys()].filter((id) => !rows.some((r) => r.id === id));
      if (extra.length > 0) {
        const { data: moved } = await db.from("repos").select(LIST_COLS).in("id", extra);
        rows.push(...(moved ?? []));
        rows.sort((a, b) => b.momentum - a.momentum);
      }
    }
    const sparked = await withSparks(rows);
    /** `savedAs`: earlier names from the request that now point at this repo. */
    return sparked.map((r) => ({ ...r, savedAs: savedAs.get(r.id) ?? [] }));
  });

/** Runs one sweep when the stored data is stale. Safe to call often: a lease lets one caller through. */
export const sweepRadar = createServerFn({ method: "POST" }).handler(async () => {
  // Anyone's tab may call this, so the server checks staleness itself before any lease claims.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: state } = await supabaseAdmin
    .from("radar_state")
    .select("refreshed_at, step")
    .eq("id", 1)
    .maybeSingle();
  if (!sweepIsDue(state, SEED_STEPS, Date.now())) return { ran: false, stored: 0 };
  const sweep = await runSweep();
  // Readings, discovery and scores ride along; each holds its own lease, so most calls skip them.
  await runSignals().catch((error) => console.error("Signals run failed", error));
  return sweep;
});

/** The "Called it" track record. */
// Calls change only at an hourly reading: 1 minute keeps a new Call close to instant.
/**
 * Saved Calls answers in `page_snapshots`. The hourly tick that makes new Calls rebuilds them
 * right after (see `refreshSnapshots`), so a new Call shows at once; between ticks a visitor reads
 * one saved row, at most 5 minutes old, instead of five live reads.
 */
export const CALLS_SNAPSHOT_KEY = "calls:v1";
export const CALLS_SNAPSHOT_MAX_AGE_MS = 5 * 60 * 1000;
export const BOARD_DEFAULT_SNAPSHOT_KEY = "board:v1:default";
export const BOARD_DEFAULT_INPUT = { page: 1, sector: "", q: "", view: "all" } as const;
const isDefaultBoard = (d: BoardInput) =>
  d.page === 1 && d.sector === "" && d.q === "" && d.view === "all";

export const getCalls = createServerFn({ method: "GET" }).handler(async () =>
  pageCache.get(
    "calls",
    () => snapshotGet(CALLS_SNAPSHOT_KEY, CALLS_SNAPSHOT_MAX_AGE_MS, loadCalls),
    CALLS_CACHE_MS,
  ),
);

// Built on first use, not at load: a zod schema made at load time keeps zod in the browser's
// shared script even though only the server runs these rules.
const makeBoardInput = () =>
  z.object({
    page: z.number().int().min(1).max(2000).default(1),
    sector: z.string().max(40).default(""),
    /** Part of a repo name: letters, digits and . _ - / only, so it can't change the query. */
    q: z
      .string()
      .max(80)
      .regex(/^[A-Za-z0-9._/-]*$/)
      .default(""),
    view: z.enum(["all", "near", "over"]).default("all"),
  });
let boardInputCache: ReturnType<typeof makeBoardInput> | undefined;
export const boardInput = () => (boardInputCache ??= makeBoardInput());
export type BoardInput = z.infer<ReturnType<typeof makeBoardInput>>;

/** The Call board: every repo past warm-up, by Early Signal, 25 a page. Same 2-minute cache. */
export const getCallBoard = createServerFn({ method: "GET" })
  .inputValidator((d) => boardInput().parse(d ?? {}))
  .handler(async ({ data }) => {
    try {
      return await pageCache.get(`board:${JSON.stringify(data)}`, () =>
        // The first page with no filter is what nearly every visitor opens: read it saved.
        isDefaultBoard(data)
          ? snapshotGet(BOARD_DEFAULT_SNAPSHOT_KEY, CALLS_SNAPSHOT_MAX_AGE_MS, () =>
              loadCallBoard(data),
            )
          : loadCallBoard(data),
      );
    } catch (e) {
      if (!(e instanceof NotCached)) console.error(e);
      return { rows: [], total: 0, page: data.page, size: 25, failed: true as const };
    }
  });

/** One Call by its number, for its own receipt page. Same 1-minute cache as the Calls page. */
export const getCall = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ n: z.number().int().min(1).max(100000) }).parse(d))
  .handler(async ({ data }) =>
    pageCache.get(`call:${data.n}`, () => loadCall(data.n), CALLS_CACHE_MS),
  );

/** Everything the discovery sweep found, newest find first, 20 a page. Same 2-minute cache. */
export const getSweepFinds = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        page: z.number().int().min(1).max(500).default(1),
        oldest: z.boolean().default(false),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    try {
      return await pageCache.get(`finds:${data.oldest ? "old:" : ""}${data.page}`, () =>
        loadSweepFinds(data),
      );
    } catch (e) {
      if (!(e instanceof NotCached)) console.error(e);
      return { rows: [], total: 0, page: data.page, size: 20, failed: true as const };
    }
  });

export type Author = {
  owner: string;
  avatar_url: string | null;
  repos: number;
  stars: number;
  momentum: number;
  top_repo: string;
  top_sector: string;
};

/** Rows of the Builders ranking sent per page; the rest stay on the server. */
export const AUTHORS_PAGE_SIZE = 25;
/** The full ranking reads every listed repo, so it is kept five minutes (sweeps run hourly). */
const AUTHORS_CACHE_MS = 300_000;

/**
 * Every builder with a listed repo, ranked by their best repo's momentum. Read straight from the repos
 * table (not the 100-row `trending_authors` RPC) so the page can list all of them, and so the
 * adult toggle can bring adult-content builders back. Flagged repos never count. Requests that
 * arrive together share one read; errors are never kept.
 */
function allAuthors(adult: boolean): Promise<Author[]> {
  const key = authorsSnapshotKey(adult);
  return pageCache.get(
    key,
    // The full read is the slow part, so its answer is saved in the database for every instance,
    // packed to about half the size so the saved row reads faster.
    async () =>
      unpackAuthors(await snapshotGet(key, SNAPSHOT_MAX_AGE_MS, () => readAllAuthorsPacked(adult))),
    AUTHORS_CACHE_MS,
  );
}

// v2: packed rows (see packAuthors). Bumped so a new release never reads the old shape.
export const authorsSnapshotKey = (adult: boolean) => `authors:v2:${adult ? "adult" : "listed"}`;

export const readAllAuthorsPacked = async (adult: boolean) =>
  packAuthors(await readAllAuthors(adult));

export async function readAllAuthors(adult: boolean): Promise<Author[]> {
  const db = publicDb();
  const rows: AuthorRepoRow[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    let q = db
      .from("repos")
      .select("owner, name, avatar_url, sector, stars, momentum, full_name, description, topics")
      .eq("flagged", false);
    if (!adult)
      q = q
        .not("full_name", "imatch", ADULT_FILTER.name)
        .or(ADULT_FILTER.description)
        .not("topics", "ov", ADULT_FILTER.topics);
    const page = await q.order("id").range(from, from + 999);
    if (page.error) throw new Error("Authors unavailable");
    rows.push(...((page.data ?? []) as AuthorRepoRow[]));
    if ((page.data ?? []).length < 1000) break;
  }
  return rankAuthors(rows);
}

/**
 * One page of the Builders ranking: only the rows shown, plus the top three for the podium, the
 * total and the card yardstick (worked out over everyone, so it matches the full list).
 * Lowest first flips the order only; each builder keeps their momentum rank.
 */
export const getAuthorsPage = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        adult: z.boolean().default(false),
        page: z.number().int().min(1).max(100_000).default(1),
        asc: z.boolean().default(false),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const ranked = await timed("authors", () => allAuthors(data.adult));
    return authorsPage(ranked, data.page, data.asc, AUTHORS_PAGE_SIZE);
  });

export type SectorBreakdown = {
  repos: number;
  stars: number;
  forks: number;
  avg_momentum: number;
  /** Median momentum of the same unflagged, non-adult repos the Sectors page counts. */
  median_momentum: number | null;
  fresh: number;
  breakouts: number;
  climbing: number;
  languages: { language: string; count: number }[];
  licenses: { license: string; count: number }[];
  topics: { topic: string; count: number }[];
};

/**
 * Sector, owner, stars and topics for every unflagged, non-adult repo, read once and kept for two
 * minutes so every sector page can compare itself with the others without its own catalogue read.
 */
function readBuilderRows(): Promise<BuilderRow[]> {
  return pageCache.get("sector-builders:v1", async () => {
    const db = publicDb();
    const rows: BuilderRow[] = [];
    for (let page = 0; page < HEAT_MAX_PAGES; page++) {
      const { data, error } = await db
        .from("repos")
        .select("sector, owner, stars, topics")
        .eq("flagged", false)
        .not("full_name", "imatch", ADULT_FILTER.name)
        .or(ADULT_FILTER.description)
        .not("topics", "ov", ADULT_FILTER.topics)
        .order("id", { ascending: true })
        .range(page * HEAT_PAGE, page * HEAT_PAGE + HEAT_PAGE - 1);
      if (error) throw new NotCached(error.message);
      rows.push(...((data ?? []) as BuilderRow[]));
      if (!data || data.length < HEAT_PAGE) break;
    }
    if (rows.length === 0) throw new NotCached("no repos");
    return rows;
  });
}

export const getSector = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ name: z.string().max(40) }).parse(d))
  .handler(async ({ data }) =>
    // Known sectors only are saved (10 minutes, shared by every instance); anything else reads live.
    SECTOR_NAMES.includes(data.name)
      ? snapshotGet(sectorSnapshotKey(data.name), SNAPSHOT_MAX_AGE_MS, () => loadSector(data.name))
      : loadSector(data.name),
  );

export const sectorSnapshotKey = (name: string) => `sector:v1:${name}`;

export async function loadSector(name: string) {
  const data = { name };
  {
    const db = publicDb();
    const [breakdown, top, moms] = await Promise.all([
      db.rpc("sector_breakdown", { sector_name: data.name }),
      db
        .from("repos")
        .select(LIST_COLS)
        .eq("sector", data.name)
        .eq("flagged", false)
        .not("full_name", "imatch", ADULT_FILTER.name)
        .or(ADULT_FILTER.description)
        .not("topics", "ov", ADULT_FILTER.topics)
        .order("momentum", { ascending: false })
        .order("stars", { ascending: false })
        .limit(10),
      db
        .from("repos")
        .select(
          "momentum, full_name, stars, v7d, v7d_measured, pushed_at, archived, repo_created_at, commits7d:details->commits->>in7d",
        )
        .eq("sector", data.name)
        .eq("flagged", false)
        .not("full_name", "imatch", ADULT_FILTER.name)
        .or(ADULT_FILTER.description)
        .not("topics", "ov", ADULT_FILTER.topics)
        .limit(1000),
    ]);
    if (breakdown.error) throw new Error("Sector unavailable");
    let builders = null;
    try {
      const rows = await readBuilderRows();
      builders = sectorBuilders(
        data.name,
        rows,
        SECTOR_NAMES.filter((n) => n !== "Uncatalogued"),
      );
    } catch (e) {
      if (!(e instanceof NotCached)) console.error(e);
    }
    const momentum = moms.error
      ? null
      : median((moms.data ?? []).map((r) => Number(r.momentum ?? 0)));
    return {
      breakdown: {
        ...(breakdown.data as unknown as SectorBreakdown),
        median_momentum: momentum,
      },
      breadth: moms.error ? null : sectorBreadth((moms.data ?? []) as BreadthInput[]),
      activity: moms.error ? null : sectorActivity((moms.data ?? []) as unknown as ActivityInput[]),
      newcomers: moms.error
        ? null
        : sectorNewcomers((moms.data ?? []) as NewcomerInput[], Date.now()),
      builders,
      top: await withSparks(top.data ?? []),
    };
  }
}

export const getAuthor = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ login: z.string().max(100) }).parse(d))
  .handler(async ({ data }) => loadBuilder(data.login));

const HEAT_PAGE = 1000;
const HEAT_MAX_PAGES = 10;

/**
 * Sector heat for the home page, read lazily when the section comes into view and kept for
 * two minutes. Flagged and adult repos are never read. An empty answer is never kept.
 */
export const getSectorHeat = createServerFn({ method: "GET" }).handler(
  async (): Promise<SectorHeatData> => {
    try {
      return await pageCache.get(SECTOR_HEAT_SNAPSHOT_KEY, () =>
        snapshotGet(SECTOR_HEAT_SNAPSHOT_KEY, SECTORS_SNAPSHOT_MAX_AGE_MS, loadSectorHeat),
      );
    } catch (e) {
      if (!(e instanceof NotCached)) console.error(e);
      return { heat: [], unsorted: 0 };
    }
  },
);

export const SECTOR_HEAT_SNAPSHOT_KEY = "sector-heat:v2";
export const SECTOR_INTEL_SNAPSHOT_KEY = "sector-intel:v1";
/** Readings change once an hour and the hourly tick rebuilds both rows, so an hour-old row is current. */
export const SECTORS_SNAPSHOT_MAX_AGE_MS = 65 * 60 * 1000;

/**
 * Builds the sector heat from the catalogue. Saved in `page_snapshots` and rebuilt by the hourly
 * tick, because reading the whole catalogue took the Sectors page about a second per visit.
 */
export async function loadSectorHeat(): Promise<SectorHeatData> {
  const db = publicDb();
  const rows: HeatInput[] = [];
  for (let page = 0; page < HEAT_MAX_PAGES; page++) {
    const { data, error } = await db
      .from("repos")
      .select("sector, owner, name, momentum, gain_24h, v24h_measured")
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .order("id", { ascending: true })
      .range(page * HEAT_PAGE, page * HEAT_PAGE + HEAT_PAGE - 1);
    if (error) throw new NotCached(error.message);
    rows.push(...((data ?? []) as HeatInput[]));
    if (!data || data.length < HEAT_PAGE) break;
  }
  const heat = sectorHeat(rows, SECTOR_NAMES);
  if (heat.length === 0) throw new NotCached("no sector readings");
  return { heat, unsorted: unsortedCount(rows, SECTOR_NAMES) };
}

/**
 * Sector Intelligence for the Sectors page: one read of the catalogue, kept for two minutes and
 * shared by the Heatmap, Table and Charts views. Flagged and adult repos are never read.
 */
/**
 * Every unflagged, non-adult catalogue row with what Sector Intelligence reads, plus its id.
 * Shared by the Sectors page and the daily sector history, so both count the same repos.
 */
export async function readIntelRows(): Promise<(IntelInput & { id: number })[]> {
  const db = publicDb();
  const rows: (IntelInput & { id: number })[] = [];
  for (let page = 0; page < HEAT_MAX_PAGES; page++) {
    const { data, error } = await db
      .from("repos")
      .select(
        "id, sector, owner, name, stars, momentum, v1h, v24h, v7d, v1h_measured, v24h_measured, v7d_measured, gain_24h, repo_created_at",
      )
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .order("id", { ascending: true })
      .range(page * HEAT_PAGE, page * HEAT_PAGE + HEAT_PAGE - 1);
    if (error) throw new NotCached(error.message);
    rows.push(...((data ?? []) as (IntelInput & { id: number })[]));
    if (!data || data.length < HEAT_PAGE) break;
  }
  return rows;
}

/**
 * Sector history for the Chart: up to HISTORY_DAYS days of `sector_daily`, oldest first. Public
 * rows, read once per page-cache period.
 */
/** Every sector's history, read once per page-cache period and shared by the Chart and sector pages. */
function readSectorHistory(): Promise<{ rows: SectorDayRow[]; readAt: string }> {
  return pageCache.get("sector-history:v1", async () => {
    const db = publicDb();
    const from = utcDay(Date.now() - HISTORY_DAYS * 86_400_000);
    const rows: SectorDayRow[] = [];
    for (let page = 0; page < 10; page++) {
      const { data, error } = await db
        .from("sector_daily")
        .select(
          "day, sector, repos, stars_measured, stars_gained, median_growth, median_momentum, breakout, climbing, steady, cooling, source",
        )
        .gte("day", from)
        .order("day", { ascending: true })
        .order("sector", { ascending: true })
        .range(page * 1000, page * 1000 + 999);
      if (error) throw new NotCached(error.message);
      rows.push(...((data ?? []) as SectorDayRow[]));
      if (!data || data.length < 1000) break;
    }
    return { rows, readAt: new Date().toISOString() };
  });
}

export const getSectorHistory = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ rows: SectorDayRow[]; readAt: string }> => {
    try {
      return await readSectorHistory();
    } catch (e) {
      console.error(e);
      throw new Error("Sector history could not load.");
    }
  },
);

/**
 * One sector's history for its own page: its rows only, plus the last week against the week
 * before. The share needs every sector, so it is worked out here rather than in the browser.
 */
export const getSectorHistoryFor = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ name: z.string().max(40) }).parse(d))
  .handler(
    async ({ data }): Promise<{ rows: SectorDayRow[]; trend: SectorTrend; readAt: string }> => {
      try {
        const all = await readSectorHistory();
        return {
          rows: all.rows.filter((r) => r.sector === data.name),
          trend: sectorTrend(all.rows, data.name),
          readAt: all.readAt,
        };
      } catch (e) {
        console.error(e);
        throw new Error("Sector history could not load.");
      }
    },
  );

/** Builds Sector Intelligence from the catalogue; saved and refreshed like the sector heat. */
export async function loadSectorIntel(): Promise<SectorIntelData> {
  const rows = await readIntelRows();
  const now = Date.now();
  const sectors = sectorIntel(rows, SECTOR_NAMES, now);
  if (sectors.length === 0) throw new NotCached("no sector readings");
  return {
    sectors,
    unsorted: unsortedCount(rows, SECTOR_NAMES),
    readAt: new Date(now).toISOString(),
  };
}

export const getSectorIntel = createServerFn({ method: "GET" }).handler(
  async (): Promise<SectorIntelData> => {
    try {
      return await pageCache.get(SECTOR_INTEL_SNAPSHOT_KEY, () =>
        snapshotGet(SECTOR_INTEL_SNAPSHOT_KEY, SECTORS_SNAPSHOT_MAX_AGE_MS, loadSectorIntel),
      );
    } catch (e) {
      // No readings yet is a warming-up state, not an error; a failed read is an error the page can retry.
      if (e instanceof NotCached && e.message === "no sector readings")
        return { sectors: [], unsorted: 0, readAt: new Date().toISOString() };
      console.error(e);
      throw new Error("Sector readings could not load.");
    }
  },
);

/**
 * Screener CSV: the same filters and order as the Screener, up to 500 rows read as 50-row pages.
 * Each page reuses the Screener's own 2-minute cache, so a download costs no more reads than
 * paging through the list.
 */
export async function loadScreenerExport(f: Omit<ListInput, "page" | "size">, maxRows: number) {
  const size = 50;
  const rows: Awaited<ReturnType<typeof loadList>>["rows"] = [];
  let total = 0;
  for (let page = 1; rows.length < maxRows; page++) {
    const data = listInput().parse({ ...f, page, size });
    const res = await pageCache.get(`list:${JSON.stringify(data)}`, () => loadList(data));
    total = res.total;
    rows.push(...res.rows);
    if (res.rows.length < size || rows.length >= total) break;
  }
  return { rows: rows.slice(0, maxRows), total };
}

/** Most repo rows one owner search reads: enough for every owner a short login text matches. */
const OWNER_SEARCH_ROWS = 600;

/**
 * Builders whose login contains the search text, from listed repos only (no flagged or adult repos),
 * so search boxes can offer the profile next to the repo results. Display only.
 */
export const searchOwners = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().max(80).default("") }).parse(d))
  .handler(async ({ data }) => {
    const q = ownerQuery(data.q);
    if (q.length < OWNER_QUERY_MIN) return [];
    try {
      return await pageCache.get(`owners:${q.toLowerCase()}`, async () => {
        const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
        const { data: rows, error } = await publicDb()
          .from("repos")
          .select("owner, stars")
          .ilike("owner", like)
          .eq("flagged", false)
          .not("full_name", "imatch", ADULT_FILTER.name)
          .or(ADULT_FILTER.description)
          .not("topics", "ov", ADULT_FILTER.topics)
          .order("stars", { ascending: false })
          .limit(OWNER_SEARCH_ROWS);
        if (error) throw new NotCached(error.message);
        return ownerMatches(q, (rows ?? []) as OwnerRepoIn[]);
      });
    } catch (e) {
      if (!(e instanceof NotCached)) console.error(e);
      return [];
    }
  });
