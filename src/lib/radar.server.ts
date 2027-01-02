// Server-only: reads the public catalogue, talks to GitHub and runs the refresh sweep.
import { createClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import { readmeExcerpt } from "./early";
import { storedScore } from "./pq";
import {
  BARE_ROOT,
  guardFlags,
  isHidden,
  readmeDownload,
  redirectPage,
  textHits,
  type GuardFlag,
} from "./guard";
import { isPublicRepo } from "./visibility";
import { ADULT_FILTER } from "./adult";
import { SWEEP_TARGETS, memberAddSector, sweepSector } from "./sectors";
import { withoutStarlessEstimates } from "./signals";
import { fromHeaders } from "./rate-limit";
import { forgetRepoCaches } from "./memo-cache";
import { matchTopics, pickRivals } from "./rivals";

export const LIST_COLS =
  "id, full_name, owner, name, avatar_url, description, language, topics, license, sector, stars, forks, open_issues, repo_created_at, pushed_at, fetched_at, v1h, v24h, v7d, v1h_measured, v24h_measured, v7d_measured, gain_24h, momentum, stars_per_day, early_score, early_prev, early_days, early_conf, flagged, not_featured" as const;

type Estimable = {
  stars: number;
  v1h: number;
  v24h: number;
  v7d: number;
  momentum: number;
  v1h_measured: boolean;
  v24h_measured: boolean;
  v7d_measured: boolean;
};

/** Adds each row's recent star counts (oldest first) for its trend line, and drops starless estimates. */
export async function withSparks<T extends { id: number }>(
  rows: T[],
): Promise<(T & { spark: number[] })[]> {
  if (rows.length === 0) return [];
  const { data, error } = await publicDb().rpc("repo_sparks", { ids: rows.map((r) => r.id) });
  // A sparks hiccup only drops the trend lines. Lists, dossiers and embeds still return their rows.
  if (error) console.error("repo_sparks failed", error.message);
  const byId = new Map((error ? [] : (data ?? [])).map((d) => [d.repo_id, d.points]));
  return rows.map((r) => ({
    ...("momentum" in r ? withoutStarlessEstimates(r as T & Estimable) : r),
    spark: byId.get(r.id) ?? [],
  }));
}

export function publicDb() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    // Opaque sb_ keys aren't JWTs; send only apikey, not the default Authorization bearer.
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export type GhRepo = {
  id: number;
  full_name: string;
  name: string;
  owner: { login: string; avatar_url: string };
  description: string | null;
  homepage: string | null;
  language: string | null;
  topics?: string[];
  license: { spdx_id: string | null } | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  archived: boolean;
  created_at: string;
  pushed_at: string | null;
  private?: boolean;
  visibility?: string;
};

/** Removes repos that turned out to be private, with their readings, snapshots, scans and calls. */
export type RemoveReason = "private" | "gone";

const REMOVE_REASON: Record<RemoveReason, { action: string; reason: string }> = {
  private: {
    action: "removed-private",
    reason: "GitHub marks this repository private; Omnivarus tracks public repositories only.",
  },
  gone: {
    action: "removed-gone",
    reason: "GitHub no longer serves this repository (deleted, or blocked for legal reasons).",
  },
};

/**
 * Stops tracking repos GitHub no longer shows publicly. Calls are never deleted: a Call is a dated
 * public record, and erasing the ones whose repo vanished would hide misses from the hit rate.
 */
export async function removeRepos(ids: number[], why: RemoveReason = "private") {
  if (ids.length === 0) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("repos").delete().in("id", ids);
  if (error) console.error(`Removing ${why} repos failed`, error.message);
  else
    await supabaseAdmin
      .from("guard_log")
      .insert(ids.map((id) => ({ repo_id: id, ...REMOVE_REASON[why] })));
}

/** At most this many missing repos are double-checked per readings part, to keep GitHub calls bounded. */
export const GONE_CHECKS_PER_RUN = 20;

/**
 * Which of these repos GitHub really no longer serves. A missing GraphQL answer can be a hiccup, so
 * each one is looked up again by its permanent id: only 404 (deleted) or 451 (legal block) count.
 */
export async function confirmGone(
  ids: number[],
  lookup: (id: number) => Promise<number> = async (id) =>
    (await ghSend("GET", `/repositories/${id}`)).status,
): Promise<number[]> {
  const gone: number[] = [];
  for (const id of ids.slice(0, GONE_CHECKS_PER_RUN)) {
    try {
      const status = await lookup(id);
      if (status === 404 || status === 451) gone.push(id);
    } catch (error) {
      console.error("Checking a missing repo failed", error);
    }
  }
  return gone;
}

/** True when a fetch was stopped by AbortSignal, so callers can skip writing partial results. */
export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof Error || error instanceof DOMException) &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  );
}

// Uses the owner's GitHub connection when linked; otherwise GitHub's lower public limits apply.
export async function gh<T>(path: string, post?: unknown, signal?: AbortSignal): Promise<T | null> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["GITHUB_API_KEY"];
  const viaGateway = Boolean(lovableKey && connectionKey);
  const base = viaGateway
    ? "https://connector-gateway.lovable.dev/github"
    : "https://api.github.com";
  try {
    const res = await fetch(`${base}${path}`, {
      ...(post === undefined ? {} : { method: "POST", body: JSON.stringify(post) }),
      ...(signal ? { signal } : {}),
      headers: {
        ...(post === undefined ? {} : { "Content-Type": "application/json" }),
        Accept: "application/vnd.github+json",
        "User-Agent": "omnivarus-radar",
        ...(viaGateway
          ? { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey! }
          : {}),
      },
    });
    // A renamed or moved repo answers 301 with its permanent address; follow it once through the same route.
    if (res.status === 301 && post === undefined) {
      const moved = ((await res.json().catch(() => null)) as { url?: string } | null)?.url ?? "";
      const next = /^https:\/\/api\.github\.com(\/repositories\/\d+[^?#]*)/.exec(moved)?.[1];
      if (next && !path.startsWith("/repositories/")) return await gh<T>(next, undefined, signal);
    }
    if (!res.ok) {
      const rate = fromHeaders(res.headers);
      if ((res.status === 403 || res.status === 429) && rate && rate.remaining === 0) {
        // Skipped, not broken: the next hourly run picks it up after the reset.
        console.error(
          `GitHub ${rate.resource} rate limit used up; skipped ${path} until ${new Date(rate.reset * 1000).toISOString()}`,
        );
        return null;
      }
      console.error(
        `GitHub request failed [${res.status}] for ${path}: ${(await res.text()).slice(0, 300)}`,
      );
      return null;
    }
    return (await res.json()) as T;
  } catch (error) {
    // A timed-out enrich call must not look like an empty GitHub answer, or the repo would be marked done.
    if (signal?.aborted || isAbortError(error)) throw error;
    console.error("GitHub request failed", error);
    return null;
  }
}

/**
 * A GitHub write (or a read whose status matters). Unlike `gh`, it returns the status with the body,
 * so the caller can tell "already exists" from a failure. Only the Calls fingerprint job writes.
 */
export async function ghSend<T>(
  method: "GET" | "POST" | "PUT",
  path: string,
  body?: unknown,
): Promise<{ status: number; data: T | null }> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["GITHUB_API_KEY"];
  if (!lovableKey || !connectionKey) throw new Error("The GitHub connection is not configured");
  const res = await fetch(`https://connector-gateway.lovable.dev/github${path}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      Accept: "application/vnd.github+json",
      "User-Agent": "omnivarus-radar",
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": connectionKey,
    },
  });
  const text = await res.text();
  if (!res.ok && res.status !== 404 && res.status !== 422)
    console.error(`GitHub ${method} failed [${res.status}] for ${path}: ${text.slice(0, 300)}`);
  let data: T | null = null;
  try {
    data = text ? (JSON.parse(text) as T) : null;
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

export function toRow(r: GhRepo, sector: string | null) {
  return {
    id: r.id,
    full_name: r.full_name,
    owner: r.owner.login,
    name: r.name,
    avatar_url: r.owner.avatar_url,
    description: r.description ? r.description.slice(0, 400) : null,
    homepage: r.homepage || null,
    language: r.language,
    topics: (r.topics ?? []).slice(0, 20),
    license: r.license?.spdx_id ?? null,
    sector,
    stars: r.stargazers_count,
    forks: r.forks_count,
    open_issues: r.open_issues_count,
    archived: r.archived,
    repo_created_at: r.created_at,
    pushed_at: r.pushed_at,
  };
}

const BATCH = 4; // sectors per sweep: stays under GitHub's public search limit
const STEPS_PER_ROUND = Math.ceil(SWEEP_TARGETS.length / BATCH);
/** Sweeps needed before every sector has both its fresh and its established repos. */
export const SEED_STEPS = STEPS_PER_ROUND * 2;

export const daysAgo = (d: number) =>
  new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);

/** One sweep: claims the lease, pulls a batch of sectors from GitHub and stores them. */
export async function runSweep(): Promise<{ ran: boolean; stored: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: state } = await supabaseAdmin
    .from("radar_state")
    .select("step")
    .eq("id", 1)
    .single();
  const seeding = (state?.step ?? 0) < SEED_STEPS;
  const { data: step } = await supabaseAdmin.rpc("claim_refresh", {
    min_age_seconds: seeding ? 25 : 300,
  });
  if (step === null || step === undefined) return { ran: false, stored: 0 };

  let ok = false;
  let stored = 0;
  let calls = 0;
  try {
    const start = (step % STEPS_PER_ROUND) * BATCH;
    const established = Math.floor(step / STEPS_PER_ROUND) % 2 === 1;
    const batch = SWEEP_TARGETS.slice(start, start + BATCH);
    const results = await Promise.all(
      batch.map(async (s) => {
        const q = established
          ? `${s.query} stars:>2000 pushed:>${daysAgo(30)}`
          : `${s.query} stars:>250 created:>${daysAgo(365)}`;
        calls += 1;
        const data = await gh<{ items: GhRepo[] }>(
          `/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${established ? 40 : 60}`,
        );
        return (data?.items ?? []).filter(isPublicRepo).flatMap((r) => {
          const sector = sweepSector(s, r.topics ?? [], r);
          return sector ? [toRow(r, sector)] : [];
        });
      }),
    );
    const rows = results.flat();
    if (rows.length > 0) {
      const { data, error } = await supabaseAdmin.rpc("ingest_repos", {
        payload: rows as unknown as Json,
      });
      if (error) throw new Error(error.message);
      stored = data ?? 0;
      ok = true;
    }
  } catch (error) {
    console.error("Sweep failed", error);
  }
  await supabaseAdmin.rpc("finish_refresh", { ok, calls });
  return { ran: true, stored };
}

const NAME_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export type RepoDetails = {
  v: 4;
  /** When the declared license was last rechecked against GitHub (ISO time). */
  licenseCheckedAt?: string;
  /**
   * When GitHub answers NOASSERTION: SPDX ids whose standard wording was found in the license
   * file (license-detect.ts). Empty when none matched. Absent until the file has been read.
   */
  licenseDetected?: string[];
  /** First real paragraph of the README, when it has one. */
  readme: string | null;
  languages: { name: string; bytes: number }[];
  /** Up to 100 latest default-branch commits from the last 90 days. */
  commits: {
    sampled: number;
    in7d: number;
    /** True when the 100-commit sample ends inside the 7-day window, so in7d is a minimum. */
    capped7d: boolean;
    authors: { login: string; avatar_url: string | null; count: number }[];
  };
  root: { path: string; type: "file" | "dir" }[];
  workflows: number;
  dependabot: boolean;
  securityPolicy: boolean;
  /** True when the policy is the owner's default in their public `.github` repo, not a file in this repo. */
  securityPolicyOrg?: boolean;
  owner: { type: string; since: string | null } | null;
  /** Malware-guard wording patterns found in the full README (ids only). */
  readmeHits?: string[];
  /** True when a near-empty repo's top-level page is an off-site download redirect (see redirectPage). */
  redirectPage?: boolean;
  /** True when a documents-only repo's README links straight to a program, script or archive (see readmeDownload). */
  readmeDownload?: boolean;
};

type GhCommit = {
  commit: { author: { name: string; date: string } | null };
  author: { login: string; avatar_url: string } | null;
};
type GhEntry = { name: string; type: string };

const POLICY_PATHS = ["SECURITY.md", ".github/SECURITY.md", "docs/SECURITY.md"] as const;
const orgPolicies = new Map<string, { at: number; found: boolean }>();

/**
 * GitHub shows an owner's default SECURITY.md (kept in their public `.github` repo) on every repo
 * of theirs that has none of its own. True when that default exists. Found is remembered for six
 * hours, not found for one, in memory only.
 */
export async function orgSecurityPolicy(owner: string): Promise<boolean> {
  if (!NAME_RE.test(owner)) return false;
  const k = owner.toLowerCase();
  const hit = orgPolicies.get(k);
  if (hit && Date.now() - hit.at < (hit.found ? 6 : 1) * 3_600_000) return hit.found;
  const home = await gh<GhRepo>(`/repos/${owner}/.github`);
  // Only a public `.github` repo counts: the connection may be able to see a private one.
  const found =
    home !== null && isPublicRepo(home)
      ? (
          await Promise.all(
            POLICY_PATHS.map((p) => gh<unknown>(`/repos/${owner}/.github/contents/${p}`)),
          )
        ).some(Boolean)
      : false;
  if (orgPolicies.size >= 500) orgPolicies.delete(orgPolicies.keys().next().value as string);
  orgPolicies.set(k, { at: Date.now(), found });
  return found;
}

async function fetchDetails(fullName: string, owner: string): Promise<RepoDetails | null> {
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [languages, commits, tree, dotGithub, workflows, user, readme] = await Promise.all([
    gh<Record<string, number>>(`/repos/${fullName}/languages`),
    gh<GhCommit[]>(`/repos/${fullName}/commits?since=${since}&per_page=100`),
    gh<{ tree: { path: string; type: string; size?: number }[] }>(
      `/repos/${fullName}/git/trees/HEAD`,
    ),
    gh<GhEntry[]>(`/repos/${fullName}/contents/.github`),
    gh<GhEntry[]>(`/repos/${fullName}/contents/.github/workflows`),
    gh<{ type: string; created_at: string }>(`/users/${owner}`),
    gh<{ content: string; encoding: string }>(`/repos/${fullName}/readme`),
  ]);
  if (!languages || !tree) return null;
  const weekAgo = Date.now() - 7 * 86_400_000;
  const list = commits ?? [];
  const byAuthor = new Map<string, { login: string; avatar_url: string | null; count: number }>();
  let in7d = 0;
  for (const c of list) {
    const login = c.author?.login ?? c.commit.author?.name ?? "unknown";
    const entry = byAuthor.get(login) ?? {
      login,
      avatar_url: c.author?.avatar_url ?? null,
      count: 0,
    };
    entry.count += 1;
    byAuthor.set(login, entry);
    if (c.commit.author && new Date(c.commit.author.date).getTime() >= weekAgo) in7d += 1;
  }
  const root = tree.tree.slice(0, 80).map((e) => ({
    path: e.path,
    type: e.type === "tree" ? ("dir" as const) : ("file" as const),
  }));
  const gitHubDir = (dotGithub ?? []).map((e) => e.name.toLowerCase());
  let excerpt: string | null = null;
  let readmeHits: string[] = [];
  let readmeText: string | null = null;
  if (readme?.encoding === "base64") {
    try {
      const bytes = Uint8Array.from(atob(readme.content.replace(/\s/g, "")), (c) =>
        c.charCodeAt(0),
      );
      const text = new TextDecoder().decode(bytes.slice(0, 20_000));
      excerpt = readmeExcerpt(text);
      readmeHits = textHits(text);
      readmeText = text;
    } catch {
      excerpt = null;
    }
  }
  const pageText = await rootPageText(fullName, tree.tree);
  const ownPolicy =
    gitHubDir.includes("security.md") ||
    root.some((e) => e.path.toLowerCase() === "security.md") ||
    Boolean(await gh<unknown>(`/repos/${fullName}/contents/docs/SECURITY.md`));
  const orgPolicy = ownPolicy ? false : await orgSecurityPolicy(owner);
  return {
    v: 4,
    readme: excerpt,
    languages: Object.entries(languages)
      .map(([n, bytes]) => ({ name: n, bytes }))
      .slice(0, 8),
    commits: {
      sampled: list.length,
      in7d,
      capped7d: list.length === 100 && in7d === 100,
      authors: [...byAuthor.values()].sort((x, y) => y.count - x.count).slice(0, 8),
    },
    root,
    workflows: (workflows ?? []).filter((e) => /\.ya?ml$/i.test(e.name)).length,
    dependabot: gitHubDir.some(
      (n) => n === "dependabot.yml" || n === "dependabot.yaml" || n === "renovate.json",
    ),
    securityPolicy: ownPolicy || orgPolicy,
    ...(orgPolicy ? { securityPolicyOrg: true } : {}),
    owner: user ? { type: user.type, since: user.created_at } : null,
    readmeHits,
    ...(redirectPage(pageText) ? { redirectPage: true } : {}),
    ...(readmeDownload(readmeText, root) ? { readmeDownload: true } : {}),
  };
}

/** Largest page or script read for the redirect check, and how many are read at most. */
const PAGE_MAX_BYTES = 100_000;
const PAGE_MAX_FILES = 3;

/**
 * The text of a near-empty repo's top-level web page and scripts, for the redirect check. Only read when the top level
 * holds an index.html and no folders, at most three files of up to 100 KB each. Null otherwise.
 */
async function rootPageText(
  fullName: string,
  tree: { path: string; type: string; size?: number }[],
): Promise<string | null> {
  if (tree.length === 0 || tree.length > BARE_ROOT) return null;
  if (tree.some((e) => e.type === "tree")) return null;
  if (!tree.some((e) => e.path.toLowerCase() === "index.html")) return null;
  const pages = tree
    .filter((e) => /\.(html?|m?js)$/i.test(e.path) && (e.size ?? 0) <= PAGE_MAX_BYTES)
    .sort(
      (a, b) =>
        Number(b.path.toLowerCase() === "index.html") -
        Number(a.path.toLowerCase() === "index.html"),
    )
    .slice(0, PAGE_MAX_FILES);
  const files = await Promise.all(
    pages.map((e) =>
      gh<{ content?: string; encoding?: string }>(
        `/repos/${fullName}/contents/${encodeURIComponent(e.path)}`,
      ),
    ),
  );
  const parts: string[] = [];
  for (const f of files) {
    if (f?.content && f.encoding === "base64") {
      try {
        parts.push(Buffer.from(f.content, "base64").toString("utf8").slice(0, PAGE_MAX_BYTES));
      } catch {
        // An unreadable file is skipped; the check then sees less, never more.
      }
    }
  }
  return parts.length > 0 ? parts.join("\n") : null;
}

/** The malware-guard checks for one repo, from what is on file about it. */
export function flagsFor(
  repo: {
    description: string | null;
    topics: string[];
    gain_24h: number | null;
    repo_created_at: string | null;
    homepage?: string | null;
    full_name?: string | null;
    stars?: number | null;
  },
  details: RepoDetails | null,
  maliciousDeps: number | null,
): GuardFlag[] {
  const since = details?.owner?.since;
  return guardFlags({
    description: repo.description,
    topics: repo.topics,
    readmeHits: details?.readmeHits,
    root: details?.root,
    gain24h: repo.gain_24h,
    stars: repo.stars ?? null,
    ownerAgeDays: since ? Math.floor((Date.now() - new Date(since).getTime()) / 86_400_000) : null,
    commits90d: details ? details.commits.sampled : null,
    repoAgeDays: repo.repo_created_at
      ? Math.floor((Date.now() - new Date(repo.repo_created_at).getTime()) / 86_400_000)
      : null,
    homepage: repo.homepage ?? null,
    fullName: repo.full_name ?? null,
    maliciousDeps,
    redirectPage: details?.redirectPage,
    readmeDownload: details?.readmeDownload,
  });
}

export const flagKey = (flags: GuardFlag[]) =>
  flags
    .map((f) => `${f.id}${f.level === "review" ? ":review" : ""}`)
    .sort()
    .join();

/** Stores a repo's flags when they changed and logs the change with its reason. A hidden repo also loses its Early Signal score. Returns the merged flags, including sticky lure hides. */
export async function saveFlags(
  id: number,
  stored: unknown,
  next: GuardFlag[],
  meta: { fullName?: string | undefined; source?: string } = {},
): Promise<GuardFlag[]> {
  const prev = Array.isArray(stored) ? (stored as GuardFlag[]) : [];
  // Automatic and manually reviewed lure flags stick: ageing or a later clean check does not clear them.
  for (const flag of prev) {
    if (
      (flag.id === "activity-lure" || flag.id === "manual-lure") &&
      !next.some((f) => f.id === flag.id)
    )
      next = [...next, flag];
  }
  if (flagKey(prev) === flagKey(next)) return next;
  const hidden = isHidden(next);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("repos")
    .update({
      flagged: hidden,
      flag_reasons: next as unknown as NonNullable<Json>,
      ...(hidden ? { early_score: null } : {}),
    })
    .eq("id", id);
  if (error) {
    console.error("Saving flags failed", error.message);
    return next;
  }
  const action = hidden ? "flagged" : next.length > 0 ? "needs-review" : "cleared";
  await supabaseAdmin.from("guard_log").insert({
    repo_id: id,
    full_name: meta.fullName ?? null,
    action,
    reason: `${meta.source ?? "Automatic check"}. Checks before: ${flagKey(prev) || "none"}. Checks now: ${flagKey(next) || "none"}.`,
  });
  return next;
}

/**
 * A repository with its snapshots and context. A repository not yet on file is looked up on
 * GitHub and added only when `addUnknown` is set, which callers do for signed-in visitors only
 * (`addRepo`, the scanner). Signed-out reads never reach GitHub for a new name, so nobody can
 * fill the catalogue or spend the GitHub quota without an account.
 */
/** `found_by` for a repo a signed-in member added by name (Add repo, the Q-Day scanner). */
export const ADDED_BY_MEMBER = "added";

export async function loadRepo(owner: string, name: string, opts: { addUnknown?: boolean } = {}) {
  if (!NAME_RE.test(owner) || !NAME_RE.test(name)) return null;
  const db = publicDb();
  const rows = () =>
    db
      .from("repos")
      .select(
        `${LIST_COLS}, homepage, archived, details, details_fetched_at, early_parts, ext, found_by, flag_reasons`,
      );
  const find = (fullName = `${owner}/${name}`) =>
    rows().ilike("full_name", escapeLike(fullName)).maybeSingle();
  const asked = `${owner}/${name}`.toLowerCase();

  let { data: repo } = await find();
  if (!repo) {
    // Moved or renamed on GitHub: an earlier name on file leads to the same repo without asking GitHub.
    const { data: alias } = await db
      .from("repo_aliases")
      .select("repo_id")
      .eq("old_name", asked)
      .maybeSingle();
    if (alias) ({ data: repo } = await rows().eq("id", alias.repo_id).maybeSingle());
  }
  if (!repo) {
    if (!opts.addUnknown) return null;
    const fresh = await gh<GhRepo>(`/repos/${owner}/${name}`);
    // Private repos the GitHub connection happens to see are never stored or shown.
    if (!fresh || !isPublicRepo(fresh)) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // A renamed repo we already track is not a new add, so its source stays as it was.
    const known = await db.from("repos").select("id").eq("id", fresh.id).maybeSingle();
    await supabaseAdmin.rpc("ingest_repos", {
      payload: [toRow(fresh, memberAddSector(fresh))] as unknown as Json,
    });
    // GitHub answers with the current name, which differs when the repo was renamed.
    ({ data: repo } = await find(fresh.full_name));
    if (!repo) return null;
    // Record that a signed-in member added it, so the dossier's Source line can say so.
    if (!known.error && !known.data && repo.found_by === "sector") {
      const marked = await supabaseAdmin
        .from("repos")
        .update({ found_by: ADDED_BY_MEMBER })
        .eq("id", repo.id)
        .eq("found_by", "sector");
      if (!marked.error) repo = { ...repo, found_by: ADDED_BY_MEMBER };
    }
    // Remember the name that was asked for, so old links and saved names keep working.
    if (fresh.full_name.toLowerCase() !== asked)
      await supabaseAdmin
        .from("repo_aliases")
        .upsert({ old_name: asked, repo_id: repo.id }, { onConflict: "old_name" });
  }

  const cached = repo.details as { v?: number } | null;
  let details = cached?.v === 4 ? (cached as RepoDetails) : null;
  const age = repo.details_fetched_at
    ? Date.now() - new Date(repo.details_fetched_at).getTime()
    : Infinity;
  if (!details || age > 86_400_000) {
    const next = await fetchDetails(repo.full_name, repo.owner);
    if (next) {
      details = next;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("repos")
        .update({
          details: details as unknown as Json,
          details_fetched_at: new Date().toISOString(),
        })
        .eq("id", repo.id);
    }
  }

  // Hourly readings only refresh counts, so a license added or fixed after a repo was first stored
  // would stay stale. Recheck it with each daily details refresh, and hourly while it reads as
  // missing or unrecognised (NOASSERTION), at most once an hour per repo.
  if (details) {
    const checked = details.licenseCheckedAt ? Date.parse(details.licenseCheckedAt) : 0;
    const unsure = repo.license === null || repo.license === "NOASSERTION";
    if (Date.now() - checked > (unsure ? 3_600_000 : 86_400_000)) {
      const meta = await gh<GhRepo>(`/repos/${repo.full_name}`);
      if (meta && isPublicRepo(meta) && meta.id === repo.id) {
        const license = meta.license?.spdx_id ?? null;
        details = { ...details, licenseCheckedAt: new Date().toISOString() };
        // GitHub couldn't name the file: read it and look for a standard license's wording.
        if (license === "NOASSERTION") {
          const file = await gh<{ content?: string; encoding?: string }>(
            `/repos/${repo.full_name}/license`,
          );
          if (file?.content && file.encoding === "base64") {
            const { detectLicense } = await import("@/lib/license-detect");
            const text = Buffer.from(file.content, "base64").toString("utf8");
            details = { ...details, licenseDetected: detectLicense(text).matches };
          }
        } else if (details.licenseDetected) {
          const { licenseDetected: _drop, ...rest } = details;
          details = rest;
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin
          .from("repos")
          .update({ license, details: details as unknown as Json })
          .eq("id", repo.id);
        repo = { ...repo, license };
      }
    }
  }

  // Newest readings first, so a busy repo's chart never stops at an old cap; plus its very first
  // stored reading for "Found at". Readings are kept 30 days.
  const rivalTopics = matchTopics(repo.topics);
  const [snapshots, firstSnap, siblings, sectorPool, topicPool, scan, aliases, call] =
    await Promise.all([
      db
        .from("repo_snapshots")
        .select("taken_at, stars, forks")
        .eq("repo_id", repo.id)
        .order("taken_at", { ascending: false })
        .limit(1000),
      db
        .from("repo_snapshots")
        .select("taken_at, stars, forks")
        .eq("repo_id", repo.id)
        .order("taken_at", { ascending: true })
        .limit(1),
      db.from("repos").select("stars").eq("owner", repo.owner).neq("id", repo.id).limit(200),
      // Rival pool: the sector's fastest risers plus tracked repos that share this repo's topics
      // (any sector). pickRivals ranks them below. A repo pulled in on demand has no sector, so it
      // only gets topic rivals.
      repo.sector
        ? db
            .from("repos")
            .select(LIST_COLS)
            .eq("sector", repo.sector)
            .eq("flagged", false)
            .not("full_name", "imatch", ADULT_FILTER.name)
            .or(ADULT_FILTER.description)
            .not("topics", "ov", ADULT_FILTER.topics)
            .neq("id", repo.id)
            .order("stars_per_day", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] as never[] }),
      rivalTopics.length
        ? db
            .from("repos")
            .select(LIST_COLS)
            .overlaps("topics", rivalTopics)
            .not("sector", "is", null)
            .eq("flagged", false)
            .not("full_name", "imatch", ADULT_FILTER.name)
            .or(ADULT_FILTER.description)
            .not("topics", "ov", ADULT_FILTER.topics)
            .neq("id", repo.id)
            .order("stars_per_day", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] as never[] }),
      db.from("pq_scans").select("score, scanned_at, result").eq("repo_id", repo.id).maybeSingle(),
      db.from("repo_aliases").select("old_name").eq("repo_id", repo.id).limit(5),
      import("./call-stamp.server").then((m) => m.loadRepoCall(repo.id)).catch(() => null),
    ]);

  const points = [...(snapshots.data ?? [])].reverse();
  const oldest = firstSnap.data?.[0];
  if (oldest && (!points.length || oldest.taken_at < points[0]!.taken_at)) points.unshift(oldest);
  const dayAgo = Date.now() - 86_400_000;
  const base = [...points].reverse().find((p) => new Date(p.taken_at).getTime() <= dayAgo);
  const scanResult = scan.data?.result as
    | {
        vulnerablePackages?: { affected?: number; malicious?: number } | null;
        advisories?: unknown[] | null;
      }
    | null
    | undefined;
  const flags = flagsFor(repo, details, scanResult?.vulnerablePackages?.malicious ?? null);
  const mergedFlags = await saveFlags(repo.id, repo.flag_reasons, flags, {
    fullName: repo.full_name,
    source: "Dossier check (README, files, activity)",
  });
  const { details: _d, details_fetched_at: _f, ...rest } = repo;
  const out = {
    ...withoutStarlessEstimates(rest),
    flagged: isHidden(mergedFlags),
    flag_reasons: mergedFlags,
    details,
    /** Earlier GitHub names of this repo (lowercase), when it moved or was renamed. */
    formerNames: (aliases.data ?? []).map((a) => a.old_name),
    snapshots: points,
    /** The repo's latest Call on the public record, for the marker on its star chart. */
    call,
    forkGain24h: base ? repo.forks - base.forks : null,
    ownerRepos: {
      count: siblings.data?.length ?? 0,
      stars: (siblings.data ?? []).reduce((sum, r) => sum + r.stars, 0),
    },
    alternatives: await withSparks(
      pickRivals(repo, [...(sectorPool.data ?? []), ...(topicPool.data ?? [])]),
    ),
    // Disclosure rule: the dossier gets the grade and counts, nothing more.
    scan: scan.data
      ? {
          score: storedScore(scan.data.result, scan.data.score),
          scanned_at: scan.data.scanned_at,
          codeSearched:
            (scan.data.result as { codeSearched?: boolean } | null)?.codeSearched !== false,
          affected:
            typeof scanResult?.vulnerablePackages?.affected === "number"
              ? scanResult.vulnerablePackages.affected
              : null,
          advisories: Array.isArray(scanResult?.advisories) ? scanResult.advisories.length : null,
        }
      : null,
  };
  // loadRepo can rewrite flags, license and details; drop stale cached copies of this repo.
  forgetRepoCaches(repo.owner, repo.name);
  if (asked !== repo.full_name.toLowerCase()) {
    const [askedOwner = "", askedName = ""] = asked.split("/");
    forgetRepoCaches(askedOwner, askedName);
  }
  return out;
}

/** Every tracked repository of one owner, loudest first. */
export async function loadAuthor(login: string) {
  if (!NAME_RE.test(login)) return null;
  const { data } = await publicDb()
    .from("repos")
    .select(`${LIST_COLS}, archived`)
    .ilike("owner", escapeLike(login))
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics)
    .order("momentum", { ascending: false })
    .order("stars", { ascending: false })
    .limit(60);
  if (!data || data.length === 0) return null;
  return { owner: data[0]!.owner, avatar_url: data[0]!.avatar_url, repos: await withSparks(data) };
}
