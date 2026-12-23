import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readDependencySafety } from "./depsec.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Known vulnerabilities, malicious packages, install scripts and lookalike names. Public, read live. */
export const getDependencySafety = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readDependencySafety(data.owner, data.name));
