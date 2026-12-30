import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Admins only. The role check happens here on the server; the webhooks never leave the server. */
export const sendDiscordTestAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ channel: z.enum(["calls", "breakouts"]) }).parse(d))
  .handler(async ({ context, data: input }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || data !== true) throw new Error("Forbidden: admins only");
    const { sendTestAlert } = await import("./discord-alerts.server");
    return sendTestAlert(input.channel);
  });
