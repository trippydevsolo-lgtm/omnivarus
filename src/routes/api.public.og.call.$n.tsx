import { createFileRoute } from "@tanstack/react-router";

import { HIT_7D, callOutcome } from "@/lib/early";
import { loadCall } from "@/lib/early.server";
import { noStoreText } from "@/lib/http-cache";
import { callCardSvg } from "@/lib/og-card";
import { pngResponse, svgToPng } from "@/lib/og-image.server";
import { CALLS_CACHE_MS, pageCache } from "@/lib/memo-cache";
import { formatCompact } from "@/lib/signals";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

// Link-preview picture for one Call's page. Stored readings only; an unknown number is a 404.
// A call not yet graded says "Due <date>", never a guess.
export const Route = createFileRoute("/api/public/og/call/$n")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const n = /^[1-9]\d{0,5}$/.test(params.n) ? Number(params.n) : null;
          const data = n
            ? await pageCache.get(`call:${n}`, () => loadCall(n), CALLS_CACHE_MS)
            : null;
          const c = data?.call;
          if (!c || !n) return noStoreText("Not found", 404);
          const outcome = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null);
          // Day and month only, so it fits its tile at full size.
          const due = new Date(new Date(c.called_at).getTime() + 7 * 86_400_000).toLocaleDateString(
            "en-GB",
            { day: "numeric", month: "short", timeZone: "UTC" },
          );
          return pngResponse(
            await svgToPng(
              callCardSvg({
                n,
                fullName: c.full_name,
                calledAt: day(c.called_at),
                score: c.score,
                starsAtCall: formatCompact(c.stars_at_call),
                starsNow: c.stars_now === null ? null : formatCompact(c.stars_now),
                result7: outcome === "hit" ? "Hit" : outcome === "miss" ? "Miss" : `Due ${due}`,
              }),
            ),
          );
        } catch (error) {
          console.error("Call preview failed", error);
          return noStoreText("Preview unavailable", 503);
        }
      },
    },
  },
});
