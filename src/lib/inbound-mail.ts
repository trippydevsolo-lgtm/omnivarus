/**
 * Mail sent to any @omnivarus.dev address lands in Resend's Receiving inbox. A signed
 * `email.received` webhook asks the server to forward a copy to the owner's Gmail.
 * Pure and tested; the network side lives in `inbound-mail.server.ts`.
 */
export const FORWARD_TO = "trippydevsolo@gmail.com";
export const FORWARD_FROM = "Omnivarus inbox <inbox@omnivarus.dev>";
/** DMARC aggregate reports stay in Resend only: they are machine reports, not mail to read. */
const KEEP_IN_RESEND = new Set(["dmarc@omnivarus.dev"]);
/** Svix rejects deliveries older than five minutes; so do we, against replays. */
export const MAX_SKEW_S = 5 * 60;

export type ReceivedEmail = {
  from: string;
  to: string[];
  subject?: string | null;
  text?: string | null;
  html?: string | null;
  attachments?: { filename?: string | null }[] | null;
};

const addr = (s: string) => (/<([^>]+)>/.exec(s)?.[1] ?? s).trim().toLowerCase();

/** Whether a received message should be copied to Gmail. */
export function shouldForward(e: Pick<ReceivedEmail, "from" | "to">): boolean {
  const to = e.to.map(addr);
  if (to.length === 0 || to.every((a) => KEEP_IN_RESEND.has(a))) return false;
  // Never forward mail our own senders wrote: that could loop.
  if (addr(e.from).endsWith("@omnivarus.dev")) return false;
  return true;
}

/** The copy sent to Gmail. Replying in Gmail goes to the original sender. */
export function buildForward(e: ReceivedEmail) {
  const to = e.to.map(addr).join(", ");
  const files = (e.attachments ?? []).map((a) => a.filename || "file").filter(Boolean);
  const note = `Sent to ${to} from ${e.from}.${
    files.length
      ? ` Attachments (open them in Resend, Emails, Receiving): ${files.join(", ")}.`
      : ""
  }`;
  const subject = (e.subject || "(no subject)").slice(0, 300);
  return {
    from: FORWARD_FROM,
    to: [FORWARD_TO],
    reply_to: e.from,
    subject: `[${to}] ${subject}`.slice(0, 400),
    text: `${note}\n\n${e.text ?? ""}`.slice(0, 200_000),
    ...(e.html ? { html: `<p>${escapeHtml(note)}</p><hr>${e.html}`.slice(0, 400_000) } : {}),
  };
}

function escapeHtml(s: string) {
  return s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );
}

const b64 = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Checks a Svix-signed webhook (the scheme Resend uses). Constant-time compare. */
export async function verifySvix(
  secret: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  body: string,
  nowS: number,
): Promise<boolean> {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowS - ts) > MAX_SKEW_S) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    unb64(secret.replace(/^whsec_/, "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = b64(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)),
  );
  return signature
    .split(" ")
    .map((p) => p.split(",")[1] ?? "")
    .some((sig) => sig.length === mac.length && same(sig, mac));
}

function same(a: string, b: string) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
