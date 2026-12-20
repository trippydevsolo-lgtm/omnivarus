// Daily watchlist email digest (opt-in, off by default). Pure helpers only: deciding whether a
// digest is due, building the email from watchlist-diff changes, and signing one-click
// unsubscribe links. The sender, the schedule and the prefs table (drizzle/drafts/0027) are not
// wired yet: the table needs an approved migration first.
import { escapeHtml, oneLine } from "@/lib/contact";
import type { RepoChange } from "@/lib/watchlist-diff";

export const DIGEST_FROM = "Omnivarus alerts <alerts@omnivarus.dev>";
export const SITE = "https://omnivarus.dev";
/** At most one digest per user per day; 20 hours leaves room for the hourly job's drift. */
export const DIGEST_MIN_GAP_MS = 20 * 60 * 60 * 1000;
/** Longest list in one email; the rest is summed up with a link to the Watchlist page. */
export const DIGEST_MAX_ROWS = 20;

/** True when the user has never had a digest, or the last one is at least 20 hours old. */
export function digestDue(lastSentAt: string | null, now = new Date()): boolean {
  if (!lastSentAt) return true;
  const t = Date.parse(lastSentAt);
  if (Number.isNaN(t)) return true;
  return now.getTime() - t >= DIGEST_MIN_GAP_MS;
}

/** Repos newly added to the list are not news: only real moves on repos already watched count. */
export function digestChanges(changes: RepoChange[]): RepoChange[] {
  return changes.filter((c) => !c.isNew);
}

const LABEL: Record<string, string> = {
  BREAKOUT: "Breakout",
  CLIMBING: "Climbing",
  STEADY: "Steady",
  COOLING: "Cooling",
  FLAGGED: "Malware-flagged",
};
const labelName = (l: string | null) =>
  l ? (LABEL[l] ?? l.charAt(0) + l.slice(1).toLowerCase()) : "";
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** One plain-language line per repo, the same facts as the Watchlist's "since your last visit". */
export function describeChange(c: RepoChange): string {
  const parts: string[] = [];
  if (c.labelFrom !== null && c.labelFrom !== c.labelTo)
    parts.push(`${labelName(c.labelFrom)} → ${labelName(c.labelTo)}`);
  if (c.starsDelta !== 0) parts.push(`${signed(c.starsDelta)} stars`);
  if (c.momentumDelta !== 0) parts.push(`momentum ${signed(c.momentumDelta)}`);
  if (c.earlyFrom !== c.earlyTo) {
    if (c.earlyTo === null) parts.push("Early Signal warming up again");
    else if (c.earlyFrom === null) parts.push(`Early Signal ${c.earlyTo}`);
    else parts.push(`Early Signal ${c.earlyFrom} → ${c.earlyTo}`);
  }
  return parts.join(" · ") || "Changed";
}

const repoUrl = (fullName: string) =>
  `${SITE}/repo/${fullName.split("/").map(encodeURIComponent).join("/")}`;

export type DigestEmail = {
  from: string;
  to: string[];
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
};

/** The digest email, or null when nothing on the list moved (then nothing is sent). */
export function buildDigestEmail(input: {
  to: string;
  changes: RepoChange[];
  unsubscribeUrl: string;
}): DigestEmail | null {
  const changes = digestChanges(input.changes);
  if (changes.length === 0) return null;
  const shown = changes.slice(0, DIGEST_MAX_ROWS);
  const more = changes.length - shown.length;
  const alerts = changes.filter((c) => c.labelFrom !== null && c.labelFrom !== c.labelTo).length;
  const subject =
    alerts > 0
      ? `Omnivarus: ${alerts} watched repo${alerts === 1 ? "" : "s"} changed signal`
      : `Omnivarus: ${changes.length} watched repo${changes.length === 1 ? "" : "s"} moved`;

  const lines = shown.map(
    (c) => `- ${oneLine(c.full_name)}: ${describeChange(c)}\n  ${repoUrl(c.full_name)}`,
  );
  const text = [
    "Here's what moved on your Omnivarus watchlist since your last digest.",
    "",
    ...lines,
    more > 0 ? `\nAnd ${more} more on ${SITE}/watchlist` : null,
    "",
    "Signals are statistical readings, not advice.",
    `Turn off these emails: ${input.unsubscribeUrl}`,
  ]
    .filter((l) => l !== null)
    .join("\n");

  const rows = shown
    .map(
      (c) =>
        `<li style="margin:0 0 8px"><a href="${escapeHtml(repoUrl(c.full_name))}" style="color:#00b96b">${escapeHtml(c.full_name)}</a><br><span style="color:#444">${escapeHtml(describeChange(c))}</span></li>`,
    )
    .join("");
  const html = `<p>Here's what moved on your Omnivarus watchlist since your last digest.</p><ul style="padding-left:18px">${rows}</ul>${
    more > 0 ? `<p>And ${more} more on <a href="${SITE}/watchlist">your Watchlist</a>.</p>` : ""
  }<p style="color:#666;font-size:12px">Signals are statistical readings, not advice. <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#666">Turn off these emails</a>.</p>`;

  return {
    from: DIGEST_FROM,
    to: [input.to],
    subject,
    text,
    html,
    headers: {
      "List-Unsubscribe": `<${input.unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

// ---- One-click unsubscribe tokens -------------------------------------------------------------
// token = base64url(userId.nonce).base64url(HMAC-SHA256(secret, userId.nonce)). Rotating the
// user's nonce in the table invalidates every old link. No sign-in is needed to unsubscribe.

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromB64url = (s: string) => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (ch) => ch.charCodeAt(0));
};

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

export async function signUnsubscribe(
  userId: string,
  nonce: string,
  secret: string,
): Promise<string> {
  if (!secret) throw new Error("unsubscribe secret missing");
  const payload = `${userId}.${nonce}`;
  return `${b64url(enc.encode(payload))}.${b64url(await hmac(secret, payload))}`;
}

/** Returns the user id and nonce when the token is genuine, otherwise null. Constant-time compare. */
export async function verifyUnsubscribe(
  token: string,
  secret: string,
): Promise<{ userId: string; nonce: string } | null> {
  if (!secret || typeof token !== "string" || token.length > 400) return null;
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  let payload: string;
  let given: Uint8Array;
  try {
    payload = new TextDecoder().decode(fromB64url(p));
    given = fromB64url(sig);
  } catch {
    return null;
  }
  const want = await hmac(secret, payload);
  if (given.length !== want.length) return null;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want[i]! ^ given[i]!;
  if (diff !== 0) return null;
  const dot = payload.indexOf(".");
  if (dot <= 0) return null;
  return { userId: payload.slice(0, dot), nonce: payload.slice(dot + 1) };
}

export const unsubscribeUrl = (token: string) =>
  `${SITE}/unsubscribe?t=${encodeURIComponent(token)}`;
