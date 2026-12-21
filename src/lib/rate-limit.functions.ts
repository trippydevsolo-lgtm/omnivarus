import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { readGithubRateLimit } from "./rate-limit.server";

/** Admins only. The role check happens here on the server, never in the browser. */
export const getGithubRateLimit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || data !== true) throw new Error("Forbidden: admins only");
    return readGithubRateLimit();
  });
