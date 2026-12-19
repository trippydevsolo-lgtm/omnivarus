import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readBuildSecurity } from "./buildsec.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** CI/CD, cloud identity and secrets hygiene evidence for a repository, read live from GitHub. Public. */
export const getBuildSecurity = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readBuildSecurity(data.owner, data.name));
