import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runJob } from "@/lib/early.server";

// Called on a schedule: keeps readings, discovery and Early Signal scores moving when nobody is visiting.
export const Route = createFileRoute("/api/public/jobs/tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const body = (await request.json().catch(() => ({}))) as { job?: string };
        const result = await runJob(body.job === "readings" ? "readings" : "signals");
        return Response.json({ ok: true, result });
      },
    },
  },
});
