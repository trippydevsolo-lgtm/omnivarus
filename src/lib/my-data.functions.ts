import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { readMyData } from "./my-data.server";

/**
 * Signed-in members only, and only their own account: the id comes from the verified session.
 * Returns the file's text, ready to save.
 */
export const downloadMyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => JSON.stringify(await readMyData(context.userId), null, 2));
