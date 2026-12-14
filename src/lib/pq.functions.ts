import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { readScan, runScan } from "./pq.server";
import { loadBoard } from "./qday.server";
import { publicDb } from "./radar.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Stored scan for a repository, if one exists. Public. */
export const getScan = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readScan(data.owner, data.name));

/** Starts a scan. Signed-in visitors only: each scan spends shared GitHub search quota. */
export const startScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => runScan(data.owner, data.name));

export const getRecentScans = createServerFn({ method: "GET" }).handler(async () => {
  const { data } = await publicDb()
    .from("pq_scans")
    .select("full_name, score, scanned_at")
    .order("scanned_at", { ascending: false })
    .limit(24);
  return data ?? [];
});

/** The Q-Day leaderboard: every listed library with its latest reading, ranked. Public. */
export const getBoard = createServerFn({ method: "GET" }).handler(async () => loadBoard());
