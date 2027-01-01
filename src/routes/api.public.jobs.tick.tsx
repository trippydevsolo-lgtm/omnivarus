import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { READING_PARTS, runJob } from "@/lib/early.server";
import { withNoStore } from "@/lib/http-cache";
import { broadcastLive } from "@/lib/live.server";
import { runTickWithHourlyCheckIn } from "@/lib/sentry-cron";
import { refreshSnapshots } from "@/lib/snapshot-refresh.server";

// Called on a schedule: keeps readings, discovery and Early Signal scores moving when nobody is visiting.
export const Route = createFileRoute("/api/public/jobs/tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return withNoStore(authFailure);
        const body = (await request.json().catch(() => ({}))) as { job?: string; part?: number };
        const part =
          Number.isInteger(body.part) && (body.part ?? 0) >= 0 && (body.part ?? 0) < READING_PARTS
            ? (body.part ?? 0)
            : 0;
        const job = body.job === "readings" || body.job === "qday" ? body.job : "signals";
        // One Sentry cron check-in per hour, from the guard tick only, after the job finishes.
        // A check-in failure never changes the job result; a failed step still reports error.
        const result = await runTickWithHourlyCheckIn(
          job,
          part,
          request.url,
          () => runJob(job, part),
          (r) => Array.isArray(r.failed) && r.failed.length > 0,
        );
        // Save fresh Status, Homepage and Builders answers before open tabs are told to refetch.
        const snapshots = await refreshSnapshots();
        // Rising history: the first tick of each UTC day keeps that day's Rising list.
        // Display only; a failure is logged and never fails the job.
        const rising = await import("@/lib/builders.server")
          .then((m) => m.recordRisingDay())
          .catch(() => "failed" as const);
        // Open tabs refetch on this ping (throttled); a failed ping never fails the job.
        const live = await broadcastLive({ kind: job });
        return withNoStore(Response.json({ ok: true, result, snapshots, rising, live }));
      },
    },
  },
});
