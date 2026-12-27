import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readAgentSecurity } from "./agentsec.server";
import { forTracked } from "./tracked.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** AI and agent security evidence for a repository, read live from GitHub. Public, tracked repos only. */
export const getAgentSecurity = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => forTracked(data.owner, data.name, readAgentSecurity));
