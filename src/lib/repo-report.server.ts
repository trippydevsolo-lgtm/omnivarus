import { ContactLimiter } from "./contact";
import { buildReportEmail, storedReason, type ReportInput, type ReportResult } from "./repo-report";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
const limiter = new ContactLimiter();

/**
 * Files a report for `userId`, which the caller has already verified from the session. The repo's
 * name and flag come from our database, never from the browser. The email is a heads-up only: if it
 * fails, the report is still saved and waits on /admin/reports.
 */
export async function fileReport(userId: string, d: ReportInput): Promise<ReportResult> {
  if (!limiter.allow(userId, Date.now())) return { ok: false, reason: "rate-limited" };
  const db = await admin();
  const { data: repo } = await db
    .from("repos")
    .select("id, full_name, flagged")
    .eq("id", d.repoId)
    .maybeSingle();
  if (!repo) return { ok: false, reason: "invalid" };

  const reason = storedReason(d.kind, d.reason);
  const { error } = await db
    .from("repo_reports")
    .insert({ repo_id: repo.id, full_name: repo.full_name, reason, user_id: userId });
  // One report per person per repo: a second one is already on file, so say thanks and email nothing.
  if (error?.code === "23505") return { ok: true, duplicate: true };
  if (error) {
    console.error("report: insert failed", error.code);
    return { ok: false, reason: "unavailable" };
  }

  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (lovableKey && resendKey) {
    const res = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": resendKey,
      },
      body: JSON.stringify(
        buildReportEmail({
          fullName: repo.full_name,
          kind: d.kind,
          reason: d.reason,
          flagged: repo.flagged,
        }),
      ),
    }).catch(() => null);
    if (!res || !res.ok) console.error("report: Resend heads-up failed", res?.status ?? "network");
  }
  return { ok: true, duplicate: false };
}
