import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { reportInput } from "./repo-report.schema";
import { fileReport } from "./repo-report.server";

/** Signed-in members only; the reporter's id comes from the verified session, never the browser. */
export const submitRepoReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reportInput.parse(d))
  .handler(async ({ data, context }) => fileReport(context.userId, data));
