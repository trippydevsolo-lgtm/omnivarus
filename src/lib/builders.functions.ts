import { createServerFn } from "@tanstack/react-start";

import { loadBuilders, loadFollowTotals, loadGraph } from "./builders.server";

/** Rising builders and recent builder moves. Public. */
export const getBuilders = createServerFn({ method: "GET" }).handler(async () => loadBuilders());

/** Who commits where, for the builder graph. Public. */
export const getGraph = createServerFn({ method: "GET" }).handler(async () => loadGraph());

/** Follows made on Omnivarus per builder (totals only), for the Followers trending tab. Public. */
export const getFollowTotals = createServerFn({ method: "GET" }).handler(async () =>
  loadFollowTotals(),
);
