import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { REPORTS_PAGE_SIZE, storedScore } from "./pq";
import { readScan, runScan } from "./pq.server";
import { allowRepoAdd } from "./repo-add-limit";
import { loadBoard } from "./qday.server";
import { NotCached, pageCache } from "./memo-cache";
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
  .handler(async ({ data, context }) =>
    runScan(data.owner, data.name, () => allowRepoAdd(context.userId)),
  );

/** One page of the latest scan reports, newest first, with the total for the pager. Public. */
export const getRecentScans = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ page: z.number().int().min(1).max(10_000) }).parse(d))
  .handler(async ({ data: input }) => {
    const from = (input.page - 1) * REPORTS_PAGE_SIZE;
    const { data, count } = await publicDb()
      .from("pq_scans")
      .select(
        "full_name, score, scanned_at, pqc:result->pqc, families:result->families, crypto:result->deps->crypto, codeSearched:result->codeSearched",
        { count: "exact" },
      )
      .order("scanned_at", { ascending: false })
      .range(from, from + REPORTS_PAGE_SIZE - 1);
    return {
      total: count ?? 0,
      rows: (data ?? []).map((s) => ({
        full_name: s.full_name,
        scanned_at: s.scanned_at,
        score: storedScore(
          {
            families: s.families,
            pqc: s.pqc,
            deps: { crypto: s.crypto ?? [] },
            codeSearched: s.codeSearched,
          },
          s.score,
        ),
        codeSearched: s.codeSearched !== false,
      })),
    };
  });

/** The Q-Day leaderboard: every listed library with its latest reading, ranked. Public. */
export const getBoard = createServerFn({ method: "GET" }).handler(async () => loadBoard());

/**
 * The top 3 scored libraries for the home page's Q-Day band. Cached like other public page
 * reads; an empty answer (read failed or nothing scored yet) is never kept.
 */
export const getBoardTop = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await pageCache.get("qday-top3", async () => {
      const top = (await loadBoard()).filter((r) => r.score !== null && r.scannedAt).slice(0, 3);
      if (top.length === 0) throw new NotCached("no scored libraries");
      return top;
    });
  } catch (e) {
    if (!(e instanceof NotCached)) console.error(e);
    return [];
  }
});
