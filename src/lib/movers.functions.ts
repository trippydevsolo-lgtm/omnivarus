import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { MOVER_SORTS } from "./movers";
import { loadMovers } from "./movers.server";

/** Public. Stored readings only: the most stars gained in 7 days, measured windows only. */
export const getMovers = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        sector: z.string().max(60).nullable().optional(),
        sort: z.enum(MOVER_SORTS).default("gain"),
        asc: z.boolean().default(false),
        page: z.number().int().min(1).max(10_000).default(1),
      })
      .parse(d),
  )
  .handler(async ({ data }) =>
    loadMovers({ sector: data.sector ?? null, sort: data.sort, asc: data.asc, page: data.page }),
  );
