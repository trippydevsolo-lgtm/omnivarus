import { getRequestHeader } from "@tanstack/react-start/server";

import {
  buildContactEmail,
  ContactLimiter,
  looksLikeBot,
  tooManyLinks,
  type ContactInput,
  type ContactResult,
} from "./contact";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const limiter = new ContactLimiter();

/** Sends one contact-form message to the Omnivarus inbox through Resend. Stores nothing. */
export async function sendContact(d: ContactInput): Promise<ContactResult> {
  if (looksLikeBot(d)) return { ok: true };
  if (tooManyLinks(d.message)) return { ok: false, reason: "invalid" };
  const ip =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  if (!limiter.allow(ip, Date.now())) return { ok: false, reason: "rate-limited" };

  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) return { ok: false, reason: "unavailable" };

  const res = await fetch(`${GATEWAY_URL}/emails`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": resendKey,
    },
    body: JSON.stringify(buildContactEmail(d)),
  }).catch(() => null);
  if (!res || !res.ok) {
    console.error("contact: Resend send failed", res?.status ?? "network");
    return { ok: false, reason: "unavailable" };
  }
  return { ok: true };
}
