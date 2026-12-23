import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readRepoFit } from "./fit.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Sign-in and crypto library families for a repository, for the adaptive People & risk tab. Public. */
export const getRepoFit = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readRepoFit(data.owner, data.name));
