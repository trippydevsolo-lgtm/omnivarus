import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readScorecard } from "./scorecard.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** OpenSSF Scorecard reading for a repository, read live from the free public API. Public. */
export const getScorecard = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readScorecard(data.owner, data.name));
