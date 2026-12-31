import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { forTracked } from "./tracked.server";
import { readReleases, readUpkeep } from "./upkeep.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** The latest GitHub releases as facts: version, age, cadence, 0.x. Public, read live. */
export const getReleases = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => forTracked(data.owner, data.name, readReleases));

/** Merge and close times, outside contributions and contribution paths. Public, read live. */
export const getUpkeep = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => forTracked(data.owner, data.name, readUpkeep));
