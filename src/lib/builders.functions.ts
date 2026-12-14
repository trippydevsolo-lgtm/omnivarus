import { createServerFn } from "@tanstack/react-start";

import { loadBuilders, loadFollowerTrends, loadGraph } from "./builders.server";

/** Rising builders and recent builder moves. Public. */
export const getBuilders = createServerFn({ method: "GET" }).handler(async () => loadBuilders());

/** Who commits where, for the builder graph. Public. */
export const getGraph = createServerFn({ method: "GET" }).handler(async () => loadGraph());

/** Builders with their follower readings, for the followers-trending page. Public. */
export const getFollowerTrends = createServerFn({ method: "GET" }).handler(async () => loadFollowerTrends());
