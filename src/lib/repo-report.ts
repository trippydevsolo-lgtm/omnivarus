// Repo reports: the two kinds, their limits and the email the admin inbox gets. Pure and tested.
// A report is stored in repo_reports (reviewed on /admin/reports); the email is only a heads-up.
// It never carries the reporter's name, email or account id.
import { z } from "zod";

import { CONTACT_TO, escapeHtml, oneLine } from "./contact";

export const REPORT_FROM = "Omnivarus reports <reports@omnivarus.dev>";
export const REPORT_KINDS = ["problem", "false-positive"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
/** Stored at the start of the reason, so appeals stand out in the queue without a schema change. */
export const APPEAL_PREFIX = "[Flag appeal] ";
export const MIN_REASON = 3;
/** repo_reports.reason allows 500 characters; the prefix needs room. */
export const MAX_REASON = 500 - APPEAL_PREFIX.length;

export const reportInput = z.object({
  repoId: z.number().int().positive(),
  kind: z.enum(REPORT_KINDS).default("problem"),
  reason: z.string().trim().min(MIN_REASON).max(MAX_REASON),
});
export type ReportInput = z.infer<typeof reportInput>;
export type ReportResult =
  | { ok: true; duplicate: boolean }
  | { ok: false; reason: "invalid" | "rate-limited" | "unavailable" };

export function storedReason(kind: ReportKind, reason: string): string {
  const r = reason.trim();
  return kind === "false-positive" ? `${APPEAL_PREFIX}${r}` : r;
}

/** Splits a stored reason back into its kind and the reporter's words. */
export function readReason(stored: string): { kind: ReportKind; text: string } {
  return stored.startsWith(APPEAL_PREFIX)
    ? { kind: "false-positive", text: stored.slice(APPEAL_PREFIX.length) }
    : { kind: "problem", text: stored };
}

const SAFE_NAME = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

export function buildReportEmail(r: {
  fullName: string;
  kind: ReportKind;
  reason: string;
  flagged: boolean;
}) {
  const name = SAFE_NAME.test(r.fullName) ? r.fullName : "unknown/repo";
  const label = r.kind === "false-positive" ? "Flag appeal" : "Repo report";
  const subject = oneLine(`[Omnivarus] ${label}: ${name}`).slice(0, 150);
  const dossier = `https://omnivarus.dev/repo/${name}`;
  const queue = "https://omnivarus.dev/admin/reports";
  const state = r.flagged ? "Flagged by the malware guard" : "Not flagged";
  const text = [
    `${label} for ${name} (${state})`,
    "",
    r.reason,
    "",
    `Dossier: ${dossier}`,
    `Review it: ${queue}`,
    "",
    "The reporter's name and email are not included. Sign in as an admin to mark it reviewed or dismissed.",
  ].join("\n");
  const html = `<p><strong>${escapeHtml(label)}</strong> for <a href="${dossier}">${escapeHtml(name)}</a> (${escapeHtml(state)})</p><p style="white-space:pre-wrap">${escapeHtml(r.reason)}</p><p><a href="${queue}">Open the report queue</a></p><p style="color:#666">The reporter's name and email are not included.</p>`;
  return { from: REPORT_FROM, to: [CONTACT_TO], subject, text, html };
}
