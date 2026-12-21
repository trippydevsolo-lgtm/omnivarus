import { buildForward, shouldForward, type ReceivedEmail } from "./inbound-mail";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

/** Reads one received email from Resend and forwards a copy to Gmail. Stores nothing. */
export async function forwardReceived(emailId: string): Promise<"sent" | "skipped" | "failed"> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) return "failed";
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": resendKey,
  };
  const got = await fetch(`${GATEWAY_URL}/emails/receiving/${encodeURIComponent(emailId)}`, {
    headers,
  }).catch(() => null);
  if (!got || !got.ok) {
    console.error("inbound: could not read received email", got?.status ?? "network");
    return "failed";
  }
  const email = (await got.json()) as ReceivedEmail;
  if (!shouldForward(email)) return "skipped";
  const sent = await fetch(`${GATEWAY_URL}/emails`, {
    method: "POST",
    headers,
    body: JSON.stringify(buildForward(email)),
  }).catch(() => null);
  if (!sent || !sent.ok) {
    console.error("inbound: forward failed", sent?.status ?? "network");
    return "failed";
  }
  return "sent";
}
