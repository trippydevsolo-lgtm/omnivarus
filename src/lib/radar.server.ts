// Server-only: reads the public catalogue, talks to GitHub and runs the refresh sweep.
import { createClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import { SECTORS } from "./sectors";

export const LIST_COLS =
  "id, full_name, owner, name, avatar_url, description, language, topics, license, sector, stars, forks, open_issues, repo_created_at, pushed_at, fetched_at, v1h, v24h, v7d, v1h_measured, v24h_measured, v7d_measured, gain_24h, momentum, stars_per_day" as const;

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

type GhRepo = {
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
};

// Uses the owner's GitHub connection when linked; otherwise GitHub's lower public limits apply.
async function gh<T>(path: string): Promise<T | null> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["GITHUB_API_KEY"];
  const viaGateway = Boolean(lovableKey && connectionKey);
  const base = viaGateway ? "https://connector-gateway.lovable.dev/github" : "https://api.github.com";
  try {
    const res = await fetch(`${base}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "firstblip-radar",
        ...(viaGateway
          ? { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connectionKey! }
          : {}),
      },
    });
    if (!res.ok) {
      console.error(`GitHub request failed [${res.status}] for ${path}: ${(await res.text()).slice(0, 300)}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (error) {
    console.error("GitHub request failed", error);
    return null;
  }
}

function toRow(r: GhRepo, sector: string | null) {
  return {
    id: r.id,
    full_name: r.full_name,
    owner: r.owner.login,
    name: r.name,
    avatar_url: r.owner.avatar_url,
    description: r.description ? r.description.slice(0, 400) : null,
    homepage: r.homepage || null,
    language: r.language,
    topics: (r.topics ?? []).slice(0, 12),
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
const STEPS_PER_ROUND = Math.ceil(SECTORS.length / BATCH);
/** Sweeps needed before every sector has both its fresh and its established repos. */
export const SEED_STEPS = STEPS_PER_ROUND * 2;

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);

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
    const batch = SECTORS.slice(start, start + BATCH);
    const results = await Promise.all(
      batch.map(async (s) => {
        const q = established
          ? `${s.query} stars:>3000 pushed:>${daysAgo(30)}`
          : `${s.query} stars:>250 created:>${daysAgo(365)}`;
        calls += 1;
        const data = await gh<{ items: GhRepo[] }>(
          `/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${established ? 40 : 60}`,
        );
        return (data?.items ?? []).map((r) => toRow(r, s.name));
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
  contributors: { login: string; avatar_url: string; contributions: number }[];
  languages: { name: string; bytes: number }[];
};

/** A repository with its snapshots. Unknown repositories are fetched from GitHub on demand. */
export async function loadRepo(owner: string, name: string) {
  if (!NAME_RE.test(owner) || !NAME_RE.test(name)) return null;
  const db = publicDb();
  const find = () =>
    db
      .from("repos")
      .select(`${LIST_COLS}, homepage, archived, details, details_fetched_at`)
      .ilike("full_name", escapeLike(`${owner}/${name}`))
      .maybeSingle();

  let { data: repo } = await find();
  if (!repo) {
    const fresh = await gh<GhRepo>(`/repos/${owner}/${name}`);
    if (!fresh) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc("ingest_repos", { payload: [toRow(fresh, null)] as unknown as Json });
    ({ data: repo } = await find());
    if (!repo) return null;
  }

  let details = repo.details as RepoDetails | null;
  const age = repo.details_fetched_at
    ? Date.now() - new Date(repo.details_fetched_at).getTime()
    : Infinity;
  if (age > 86_400_000) {
    const [contributors, languages] = await Promise.all([
      gh<{ login: string; avatar_url: string; contributions: number }[]>(
        `/repos/${repo.full_name}/contributors?per_page=8`,
      ),
      gh<Record<string, number>>(`/repos/${repo.full_name}/languages`),
    ]);
    if (contributors && languages) {
      details = {
        contributors: contributors.map((c) => ({
          login: c.login,
          avatar_url: c.avatar_url,
          contributions: c.contributions,
        })),
        languages: Object.entries(languages)
          .map(([n, bytes]) => ({ name: n, bytes }))
          .slice(0, 8),
      };
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("repos")
        .update({ details: details as unknown as Json, details_fetched_at: new Date().toISOString() })
        .eq("id", repo.id);
    }
  }

  const { data: snapshots } = await db
    .from("repo_snapshots")
    .select("taken_at, stars, forks")
    .eq("repo_id", repo.id)
    .order("taken_at", { ascending: true })
    .limit(600);

  const { details: _d, details_fetched_at: _f, ...rest } = repo;
  return { ...rest, details, snapshots: snapshots ?? [] };
}
