import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { EVIDENCE_HAS, EVIDENCE_MAX_PAGE, EVIDENCE_SORTS } from "./evidence-list";
import { loadEvidencePage } from "./evidence.server";

/** Public. One page of the Early evidence list, from stored rows only. */
export const getEvidencePage = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        page: z.number().int().min(1).max(EVIDENCE_MAX_PAGE),
        sort: z.enum(EVIDENCE_SORTS),
        has: z.enum(EVIDENCE_HAS).optional(),
        sector: z.string().max(60).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => loadEvidencePage(data));
