import { createServerFn } from "@tanstack/react-start";

import { graphPositions } from "./builders";
import { loadBuilders, loadFollowTotals, loadGraph } from "./builders.server";
import { NotCached, pageCache } from "./memo-cache";

/** Rising builders and recent builder moves. Public. */
export const getBuilders = createServerFn({ method: "GET" }).handler(async () => loadBuilders());

const withPositions = (g: Awaited<ReturnType<typeof loadGraph>>) => ({
  ...g,
  pos: graphPositions(g),
});

/**
 * Who commits where, for the builder graph, with node positions already worked out. Public.
 * One read and one layout per server instance every 2 minutes; an empty graph isn't kept.
 */
export const getGraph = createServerFn({ method: "GET" }).handler(async () => {
  let empty: ReturnType<typeof withPositions> | undefined;
  try {
    return await pageCache.get("graph", async () => {
      const g = withPositions(await loadGraph());
      if (g.builders.length === 0) {
        empty = g;
        throw new NotCached("empty graph");
      }
      return g;
    });
  } catch (e) {
    if (!(e instanceof NotCached)) console.error(e);
    return empty ?? { builders: [], repos: [], links: [], pos: {} };
  }
});

/** Follows made on Omnivarus per builder (totals only), for the Followers trending tab. Public. */
export const getFollowTotals = createServerFn({ method: "GET" }).handler(async () =>
  loadFollowTotals(),
);
