import { createFileRoute } from "@tanstack/react-router";

import { originOf, repoPath, rss, xmlResponse } from "@/lib/feeds";
import { HOURLY_CACHE_CONTROL, noStoreText } from "@/lib/http-cache";
import { publicDb } from "@/lib/radar.server";

const pct = (now: number, then: number) =>
  then > 0 ? ` (${now >= then ? "+" : ""}${(((now - then) / then) * 100).toFixed(1)}%)` : "";

// Newest calls first. Reads stored calls only; repos flagged since their call are left out.
export const Route = createFileRoute("/feeds/calls.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const origin = originOf(request);
          const db = publicDb();
          const { data, error } = await db
            .from("calls")
            .select(
              "id, repo_id, full_name, called_at, score, confidence, stars_at_call, stars_7d, stars_30d, checked_7d_at, checked_30d_at",
            )
            .order("called_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(50);
          if (error) throw new Error(error.message);
          const calls = data ?? [];
          const ids = [...new Set(calls.map((c) => c.repo_id))];
          const { data: flaggedRows, error: flaggedError } = ids.length
            ? await db.from("repos").select("id").in("id", ids).eq("flagged", true)
            : { data: [] as { id: number }[], error: null };
          if (flaggedError) throw new Error(flaggedError.message);
          const flagged = new Set((flaggedRows ?? []).map((r) => r.id));
          const items = calls
            .filter((c) => !flagged.has(c.repo_id))
            .map((c) => {
              const base = c.stars_at_call;
              const week =
                c.stars_7d == null
                  ? c.checked_7d_at
                    ? "7-day check: miss (repo gone from GitHub)"
                    : "7-day check: pending"
                  : `7-day check: ${c.stars_7d.toLocaleString("en-US")} stars${pct(c.stars_7d, base)}`;
              const month =
                c.stars_30d == null
                  ? c.checked_30d_at
                    ? "30-day check: miss (repo gone from GitHub)"
                    : "30-day check: pending"
                  : `30-day check: ${c.stars_30d.toLocaleString("en-US")} stars${pct(c.stars_30d, base)}`;
              return {
                title: `Called: ${c.full_name}`,
                link: `${origin}${repoPath(c.full_name)}`,
                guid: `call-${c.id}`,
                date: c.called_at,
                body: `Early Signal ${Math.round(c.score)}, confidence ${Math.round(c.confidence)}, ${base.toLocaleString("en-US")} stars at the call. ${week}. ${month}. A hit is +10% stars in 7 days or +25% in 30 days. Not investment advice.`,
              };
            });
          return xmlResponse(
            rss({
              origin,
              path: "/feeds/calls.xml",
              title: "Omnivarus: Called it",
              description:
                "Every dated Omnivarus call, with its 7-day and 30-day results once they are in.",
              items,
            }),
            "application/rss+xml",
            HOURLY_CACHE_CONTROL,
          );
        } catch (error) {
          console.error("Calls feed failed", error);
          return noStoreText("Feed unavailable", 503);
        }
      },
    },
  },
});
