import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readCppSafety } from "./cppsec.server";
import { forTracked } from "./tracked.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** C and C++ memory-safety evidence from build files, workflows and a source sample. Public, read live. */
export const getCppSafety = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => forTracked(data.owner, data.name, readCppSafety));
