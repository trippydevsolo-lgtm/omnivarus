import { createServerFn } from "@tanstack/react-start";

import { loadBuilders, loadGraph } from "./builders.server";

/** Rising builders and recent builder moves. Public. */
export const getBuilders = createServerFn({ method: "GET" }).handler(async () => loadBuilders());

/** Who commits where, for the builder graph. Public. */
export const getGraph = createServerFn({ method: "GET" }).handler(async () => loadGraph());
