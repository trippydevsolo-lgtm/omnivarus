import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readPasskeys } from "./passkeys.server";
import { forTracked } from "./tracked.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Identity and passkeys evidence for a repository, read live from GitHub. Public, tracked repos only. */
export const getPasskeys = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => forTracked(data.owner, data.name, readPasskeys));
