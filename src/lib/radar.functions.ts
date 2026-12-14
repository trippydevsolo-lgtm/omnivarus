import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { LIST_COLS, SEED_STEPS, loadRepo, publicDb, runSweep } from "./radar.server";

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

export const getOverview = createServerFn({ method: "GET" }).handler(async () => {
  const db = publicDb();
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [overview, top, fresh] = await Promise.all([
    db.rpc("radar_overview"),
    db.from("repos").select(LIST_COLS).order("momentum", { ascending: false }).limit(48),
    db
      .from("repos")
      .select(LIST_COLS)
      .gt("repo_created_at", monthAgo)
      .order("stars", { ascending: false })
      .limit(6),
  ]);
  if (overview.error) throw new Error("Catalogue unavailable");
  return {
    overview: { ...(overview.data as unknown as Omit<Overview, "seedSteps">), seedSteps: SEED_STEPS },
    top: top.data ?? [],
    fresh: fresh.data ?? [],
  };
});

const SORTS = ["momentum", "stars", "forks", "v1h", "v24h", "v7d", "stars_per_day", "repo_created_at"] as const;

const listInput = z.object({
  q: z.string().max(80).default(""),
  sector: z.string().max(40).default(""),
  lang: z.string().max(40).default(""),
  sort: z.string().max(20).default("momentum"),
  asc: z.boolean().default(false),
  page: z.number().int().default(1),
  size: z.number().int().default(25),
});

export const listRepos = createServerFn({ method: "GET" })
  .inputValidator((d) => listInput.parse(d))
  .handler(async ({ data }) => {
    const size = Math.min(50, Math.max(1, data.size));
    const page = Math.min(400, Math.max(1, data.page));
    const sort = SORTS.find((s) => s === data.sort) ?? "momentum";
    let query = publicDb().from("repos").select(LIST_COLS, { count: "exact" });
    const q = data.q.replace(/[^\p{L}\p{N} ./_-]/gu, "").trim();
    if (q) {
      const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      query = query.or(`full_name.ilike."${like}",description.ilike."${like}"`);
    }
    if (data.sector) query = query.eq("sector", data.sector);
    if (data.lang) query = query.eq("language", data.lang);
    const { data: rows, count, error } = await query
      .order(sort, { ascending: data.asc })
      .order("id")
      .range((page - 1) * size, page * size - 1);
    if (error) {
      console.error(error);
      return { rows: [], total: 0, page, size };
    }
    return { rows: rows ?? [], total: count ?? 0, page, size };
  });

const repoInput = z.object({ owner: z.string().max(100), name: z.string().max(100) });

export const getRepo = createServerFn({ method: "GET" })
  .inputValidator((d) => repoInput.parse(d))
  .handler(async ({ data }) => loadRepo(data.owner, data.name));

export const getReposByNames = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ names: z.array(z.string().max(210)).max(60) }).parse(d))
  .handler(async ({ data }) => {
    if (data.names.length === 0) return [];
    const { data: rows } = await publicDb()
      .from("repos")
      .select(LIST_COLS)
      .in("full_name", data.names)
      .order("momentum", { ascending: false });
    return rows ?? [];
  });

/** Runs one sweep when the stored data is stale. Safe to call often: a lease lets one caller through. */
export const sweepRadar = createServerFn({ method: "POST" }).handler(async () => runSweep());
