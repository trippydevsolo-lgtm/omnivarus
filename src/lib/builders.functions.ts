import { createServerFn } from "@tanstack/react-start";

import {
  buildGraph,
  GRAPH_SNAPSHOT_KEY,
  GRAPH_SNAPSHOT_MAX_AGE,
  loadBuilders,
  loadFollowTotals,
} from "./builders.server";
import { pageCache } from "./memo-cache";
import { snapshotGet } from "./page-snapshots.server";

/** Rising builders and recent builder moves. Public. */
export const getBuilders = createServerFn({ method: "GET" }).handler(async () => loadBuilders());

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

/** Follows made on Omnivarus per builder (totals only), for the Followers trending tab. Public. */
export const getFollowTotals = createServerFn({ method: "GET" }).handler(async () =>
  loadFollowTotals(),
);
