import { createServerFn } from "@tanstack/react-start";

import { loadStatus } from "./status.server";

/** Public. Counts only; see status.ts. */
export const getStatus = createServerFn({ method: "GET" }).handler(async () => loadStatus());
