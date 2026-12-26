import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readModelSafety } from "./modelsec.server";
import { forTracked } from "./tracked.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Model and data file evidence from the repo's files and a sample of its Python. Public, read live. */
export const getModelSafety = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => forTracked(data.owner, data.name, readModelSafety));
