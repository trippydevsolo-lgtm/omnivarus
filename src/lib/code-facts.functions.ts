import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readCodeFacts } from "./code-facts.server";
import { forTracked } from "./tracked.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Tests anywhere in the tree, size, agent files and the package this repo publishes. Public, read live. */
export const getCodeFacts = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => forTracked(data.owner, data.name, readCodeFacts));
