import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { loadMovers } from "./movers.server";

/** Public. Stored readings only: the most stars gained in 7 days, measured windows only. */
export const getMovers = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ sector: z.string().max(60).nullable().optional() }).parse(d),
  )
  .handler(async ({ data }) => loadMovers(data.sector ?? null));
