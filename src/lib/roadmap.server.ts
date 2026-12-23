import { autoApprove, checkRequest, matchableRequests, normalise } from "./roadmap";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export type SubmitResult =
  | { outcome: "blocked"; reason: string }
  | { outcome: "planned"; itemId: string; itemTitle: string; where: "main" | "future" }
  | { outcome: "merged"; requestId: string; requestTitle: string }
  | { outcome: "approved" | "queued"; requestId: string };

/**
 * Runs the automatic check for one signed-in user's suggestion, saves what it decides and logs the reason.
 * The caller must already have verified `userId`.
 */
export async function submitSuggestion(
  userId: string,
  rawTitle: string,
  rawBody: string,
): Promise<SubmitResult> {
  const db = await admin();
  const title = rawTitle.replace(/\s+/g, " ").trim();
  const body = rawBody.trim();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();

  const [recent, existing] = await Promise.all([
    db
      .from("request_log")
      .select("title, decision")
      .eq("user_id", userId)
      .gt("created_at", dayAgo)
      .not("decision", "like", "admin:%")
      .limit(100),
    db
      .from("feature_requests")
      .select("id, title, status, user_id")
      .neq("status", "rejected")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  if (recent.error || existing.error) throw new Error("Suggestions are unavailable right now");

  const saved = recent.data.filter(
    (r) => r.decision === "auto-approved" || r.decision === "queued",
  );
  const verdict = checkRequest(title, body, matchableRequests(existing.data, userId), {
    // Blocked attempts may be retried after a fix; only posts that went through count as repeats.
    recentTitles: recent.data
      .filter(
        (r) =>
          r.decision !== "blocked" || saved.some((s) => normalise(s.title) === normalise(r.title)),
      )
      .map((r) => r.title),
    sentToday: saved.length,
  });
  const log = async (decision: string, reason: string, requestId: string | null = null) => {
    const { error } = await db.from("request_log").insert({
      request_id: requestId,
      user_id: userId,
      title: title.slice(0, 200) || "(empty)",
      decision,
      reason,
    });
    if (error) console.error("request log failed", error.message);
  };

  if (verdict.kind === "blocked") {
    await log("blocked", `${verdict.rule}: ${verdict.reason}`);
    return { outcome: "blocked", reason: verdict.reason };
  }
  if (verdict.kind === "planned") {
    await log("already planned", verdict.reason);
    return {
      outcome: "planned",
      itemId: verdict.itemId,
      itemTitle: verdict.itemTitle,
      where: verdict.where,
    };
  }
  if (verdict.kind === "duplicate") {
    await db
      .from("roadmap_votes")
      .upsert(
        { user_id: userId, target: `req:${verdict.requestId}` },
        { onConflict: "user_id,target", ignoreDuplicates: true },
      );
    await log("merged", verdict.reason, verdict.requestId);
    return { outcome: "merged", requestId: verdict.requestId, requestTitle: verdict.requestTitle };
  }

  const [account, rejected] = await Promise.all([
    db.auth.admin.getUserById(userId),
    db
      .from("feature_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "rejected"),
  ]);
  const created = account.data.user?.created_at;
  // An account whose age can't be read is treated as new.
  const ageDays = created ? (Date.now() - new Date(created).getTime()) / 86_400_000 : 0;
  const decision = autoApprove(ageDays, rejected.error ? 1 : (rejected.count ?? 0));

  const { data: row, error } = await db
    .from("feature_requests")
    .insert({
      user_id: userId,
      title,
      body,
      status: decision.approve ? "approved" : "pending",
      auto: decision.approve,
      reason: decision.reason,
      ...(decision.approve ? { decided_at: new Date().toISOString() } : {}),
    })
    .select("id")
    .single();
  if (error) throw new Error("Your suggestion couldn't be saved");
  await db
    .from("roadmap_votes")
    .upsert(
      { user_id: userId, target: `req:${row.id}` },
      { onConflict: "user_id,target", ignoreDuplicates: true },
    );
  await log(decision.approve ? "auto-approved" : "queued", decision.reason, row.id);
  return { outcome: decision.approve ? "approved" : "queued", requestId: row.id };
}
