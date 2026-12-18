import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { READING_PARTS, runJob } from "@/lib/early.server";

// Called on a schedule: keeps readings, discovery and Early Signal scores moving when nobody is visiting.
export const Route = createFileRoute("/api/public/jobs/tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const body = (await request.json().catch(() => ({}))) as { job?: string; part?: number };
        const part =
          Number.isInteger(body.part) && (body.part ?? 0) >= 0 && (body.part ?? 0) < READING_PARTS
            ? (body.part ?? 0)
            : 0;
        const result = await runJob(
          body.job === "readings" || body.job === "qday" ? body.job : "signals",
          part,
        );
        return Response.json({ ok: true, result });
      },
    },
  },
});
