// Contact form rules: topics, limits, the anti-spam checks and the email we send. Pure and tested.
// Submissions only ever go to the Omnivarus inbox; the sender's address is set as Reply-To and
// is never emailed, so the form cannot be used to send mail to someone else.
import { z } from "zod";

export const CONTACT_TO = "trippydevsolo@gmail.com";
export const CONTACT_FROM = "Omnivarus contact form <contact@omnivarus.dev>";
export const CONTACT_TOPICS = ["general", "bug", "correction", "privacy", "partnership"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];
export const TOPIC_LABELS: Record<ContactTopic, string> = {
  general: "General question",
  bug: "Bug report",
  correction: "Correction or takedown",
  privacy: "Privacy request",
  partnership: "Partnership or press",
};
export const MAX_NAME = 80;
export const MAX_MESSAGE = 4000;
export const MIN_MESSAGE = 10;
/** A real person takes longer than this between opening the form and sending it. */
export const MIN_FILL_MS = 3000;
/** Per address, per server worker. */
export const LIMIT_PER_WINDOW = 3;
export const WINDOW_MS = 10 * 60 * 1000;
/** All senders together, per server worker. */
export const GLOBAL_PER_HOUR = 30;

export const contactInput = z.object({
  name: z.string().trim().max(MAX_NAME).default(""),
  email: z.string().trim().email().max(200),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(MIN_MESSAGE).max(MAX_MESSAGE),
  page: z.string().trim().max(200).default(""),
  /** Hidden field: people leave it empty, bots fill it in. */
  website: z.string().max(200).default(""),
  /** Milliseconds since the form opened, measured in the browser. */
  elapsed: z.number().int().nonnegative().default(0),
});
export type ContactInput = z.infer<typeof contactInput>;

export type ContactResult =
  { ok: true } | { ok: false; reason: "invalid" | "rate-limited" | "unavailable" };

/** Bots get a quiet success so they learn nothing; nothing is sent. */
export function looksLikeBot(d: Pick<ContactInput, "website" | "elapsed">): boolean {
  return d.website.trim() !== "" || d.elapsed < MIN_FILL_MS;
}

const LINK = /https?:\/\/|www\./gi;
/** More than five links in a short note is almost always spam. */
export function tooManyLinks(message: string): boolean {
  return (message.match(LINK) ?? []).length > 5;
}

/** Strip line breaks so a value can't add headers or split the subject. */
export function oneLine(s: string): string {
  return s.replace(/[\r\n\t]+/g, " ").trim();
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Only a path on our own site, so the email never carries a link somewhere else. */
export function safePath(page: string): string {
  const p = oneLine(page);
  return p.startsWith("/") && !p.startsWith("//") ? p.slice(0, 200) : "";
}

export function buildContactEmail(d: ContactInput) {
  const name = oneLine(d.name) || "Someone";
  const email = oneLine(d.email);
  const topic = TOPIC_LABELS[d.topic];
  const page = safePath(d.page);
  const subject = `[Omnivarus] ${topic}: ${name}`.slice(0, 150);
  const text = [
    `Topic: ${topic}`,
    `From: ${name} <${email}>`,
    page ? `Sent from: https://omnivarus.dev${page}` : null,
    "",
    d.message,
    "",
    "Reply to this email to answer them directly.",
  ]
    .filter((l) => l !== null)
    .join("\n");
  const html = `<p><strong>Topic:</strong> ${escapeHtml(topic)}<br><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;${
    page ? `<br><strong>Sent from:</strong> omnivarus.dev${escapeHtml(page)}` : ""
  }</p><p style="white-space:pre-wrap">${escapeHtml(d.message)}</p><p style="color:#666">Reply to this email to answer them directly.</p>`;
  return { from: CONTACT_FROM, to: [CONTACT_TO], reply_to: email, subject, text, html };
}

/** Sliding-window limiter kept in memory. Good enough for a contact form; resets with the worker. */
export class ContactLimiter {
  private hits = new Map<string, number[]>();
  private all: number[] = [];
  allow(key: string, now: number): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    this.all = this.all.filter((t) => now - t < 60 * 60 * 1000);
    if (recent.length >= LIMIT_PER_WINDOW || this.all.length >= GLOBAL_PER_HOUR) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    this.all.push(now);
    if (this.hits.size > 5000) this.hits.clear();
    return true;
  }
}
