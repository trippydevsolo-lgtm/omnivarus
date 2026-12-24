import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readContractSafety } from "./contractsec.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Smart contract project hygiene from the repo's file names and CI workflows. Public, read live. Not an audit. */
export const getContractSafety = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readContractSafety(data.owner, data.name));
