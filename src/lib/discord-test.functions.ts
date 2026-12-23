import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Admins only. The role check happens here on the server; the webhook never leaves the server. */
export const sendDiscordTestAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || data !== true) throw new Error("Forbidden: admins only");
    const { sendTestAlert } = await import("./discord-alerts.server");
    return sendTestAlert();
  });
