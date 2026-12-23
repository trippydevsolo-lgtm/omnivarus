import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { readMobileSafety } from "./mobilesec.server";

const input = z.object({ owner: z.string().max(100), name: z.string().max(100) });

/** Mobile app safety evidence from Android and iOS config files. Public, read live. */
export const getMobileSafety = createServerFn({ method: "GET" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }) => readMobileSafety(data.owner, data.name));
