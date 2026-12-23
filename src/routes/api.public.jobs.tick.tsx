import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { READING_PARTS, runJob } from "@/lib/early.server";
import { broadcastLive } from "@/lib/live.server";
import { refreshSnapshots } from "@/lib/snapshot-refresh.server";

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
        const job = body.job === "readings" || body.job === "qday" ? body.job : "signals";
        const result = await runJob(job, part);
        // Save fresh Status, Homepage and Builders answers before open tabs are told to refetch.
        const snapshots = await refreshSnapshots();
        // Open tabs refetch on this ping (throttled); a failed ping never fails the job.
        const live = await broadcastLive({ kind: job });
        return Response.json({ ok: true, result, snapshots, live });
      },
    },
  },
});
