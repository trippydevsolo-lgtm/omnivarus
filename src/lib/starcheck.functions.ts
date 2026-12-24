import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readStarCheck } from "./starcheck.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Counts of new and empty accounts among a repo's latest stargazers, read live from GitHub. Public. */
export const getStarCheck = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readStarCheck(data.owner, data.name));
