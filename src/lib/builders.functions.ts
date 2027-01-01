import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  buildGraph,
  GRAPH_SNAPSHOT_KEY,
  GRAPH_SNAPSHOT_MAX_AGE,
  loadBuilders,
  loadFollowTotals,
  loadMovesPage,
  loadRisingHistory,
} from "./builders.server";
import { NotCached, pageCache } from "./memo-cache";
import { snapshotGet } from "./page-snapshots.server";

/** Rising builders and recent builder moves. Public. Kept 2 minutes per server instance. */
export const getBuilders = createServerFn({ method: "GET" }).handler(async () =>
  cachedUnlessFailed("builders", loadBuilders),
);

/** One page of every recorded builder move, newest or oldest first. Public. Kept 2 minutes. */
export const getMoves = createServerFn({ method: "GET" })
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
      return await pageCache.get(`moves:${data.oldest ? "old:" : ""}${data.page}`, () =>
        loadMovesPage(data.page, data.oldest),
      );
    } catch (e) {
      console.error(e);
      return { rows: [], total: 0, page: data.page, pages: 1, first: null, failed: true as const };
    }
  });

/** The Rising list as it stood on one past UTC day, and the days on file. Public. Kept 2 minutes. */
export const getRisingHistory = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        day: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable()
          .default(null),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    try {
      return await pageCache.get(`rising-history:${data.day ?? "latest"}`, () =>
        loadRisingHistory(data.day),
      );
    } catch (e) {
      console.error(e);
      return { days: [] as string[], day: null, rows: [], failed: true as const };
    }
  });

/**
 * `load`'s answer, kept 2 minutes per server instance. When one of its reads failed, the partial
 * answer is still shown but never kept, so the next visitor tries again.
 */
export async function cachedUnlessFailed<T>(
  key: string,
  load: (report: { failed: boolean }) => Promise<T>,
): Promise<T> {
  try {
    return await pageCache.get(key, async () => {
      const report = { failed: false };
      const value = await load(report);
      if (report.failed) throw new PartialAnswer(value);
      return value;
    });
  } catch (e) {
    // Visitors who arrived together share one read, and so share its partial answer too.
    if (e instanceof PartialAnswer) return e.value as T;
    throw e;
  }
}

class PartialAnswer extends NotCached {
  constructor(readonly value: unknown) {
    super("partial answer");
  }
}

type Graph = Awaited<ReturnType<typeof buildGraph>>;
const EMPTY: Graph = { builders: [], repos: [], links: [], left_out: [], pos: {} };

/**
 * Who commits where, for the builder graph, with node positions already worked out. Public.
 * Read from the saved row the hourly tick keeps fresh; per server instance it's also kept for
 * 2 minutes. An empty graph or a failed read is never kept.
 */
export const getGraph = createServerFn({ method: "GET" }).handler(async (): Promise<Graph> => {
  try {
    return await pageCache.get("graph", () =>
      snapshotGet(GRAPH_SNAPSHOT_KEY, GRAPH_SNAPSHOT_MAX_AGE, buildGraph),
    );
  } catch (e) {
    if (!(e instanceof Error && e.message === "empty graph")) console.error(e);
    return EMPTY;
  }
});

/** Follows made on Omnivarus per builder (totals only), for the Most followed tab. Public. */
export const getFollowTotals = createServerFn({ method: "GET" }).handler(async () =>
  cachedUnlessFailed("follow-totals", loadFollowTotals),
);
