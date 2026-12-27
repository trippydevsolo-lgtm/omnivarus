// A repo's latest Call, for the stamp on its share image, README card and widget.
// Stored rows only; the number is the Call's place in the public record (Call #1 is the first).
import { HIT_7D, callOutcome } from "@/lib/early";
import { publicDb } from "@/lib/radar.server";

export type RepoCall = {
  n: number;
  called_at: string;
  stars_at_call: number;
  /** "Hit", "Miss" or "Due 28 Dec". Graded on stars only. */
  result7: string;
};

const dayMonth = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export async function loadRepoCall(repoId: number): Promise<RepoCall | null> {
  const db = publicDb();
  const { data: c, error } = await db
    .from("calls")
    .select("id, called_at, stars_at_call, stars_7d, checked_7d_at")
    .eq("repo_id", repoId)
    .order("called_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!c) return null;
  // Same order as loadCall: by time, then id, so the number always matches /calls/<n>.
  const [before, tie] = await Promise.all([
    db.from("calls").select("id", { count: "exact", head: true }).lt("called_at", c.called_at),
    db
      .from("calls")
      .select("id", { count: "exact", head: true })
      .eq("called_at", c.called_at)
      .lt("id", c.id),
  ]);
  if (before.error || tie.error) throw new Error("Call stamp unavailable");
  const outcome = callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at);
  return {
    n: (before.count ?? 0) + (tie.count ?? 0) + 1,
    called_at: c.called_at,
    stars_at_call: c.stars_at_call,
    result7:
      outcome === "hit"
        ? "Hit"
        : outcome === "miss"
          ? "Miss"
          : `Due ${dayMonth(new Date(c.called_at).getTime() + 7 * 86_400_000)}`,
  };
}

export const callDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
