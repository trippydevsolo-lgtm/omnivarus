// The repo report form's input rules (zod). Only the server function imports this.
import { z } from "zod";

import { MAX_REASON, MIN_REASON, REPORT_KINDS } from "./repo-report";

export const reportInput = z.object({
  repoId: z.number().int().positive(),
  kind: z.enum(REPORT_KINDS).default("problem"),
  reason: z.string().trim().min(MIN_REASON).max(MAX_REASON),
});
export type ReportInput = z.infer<typeof reportInput>;
