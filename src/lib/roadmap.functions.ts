import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { submitSuggestion } from "./roadmap.server";

/** Signed-in visitors only. The check and the decision happen here, never in the browser. */
export const submitRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ title: z.string().max(400), body: z.string().max(4000).default("") }).parse(d),
  )
  .handler(async ({ data, context }) => submitSuggestion(context.userId, data.title, data.body));
