// Basic file checks for repos OpenSSF Scorecard has not scanned. Pure and tested.
// Plain facts from what Omnivarus already reads from GitHub each day: no new requests, no grade,
// and never an input to any score, label, Call or flag.
import { msg } from "@/i18n/messages";

import type { RepoDetails } from "./radar.server";
import { licenseLabel } from "./signals";

export type BasicState = "found" | "none" | "unknown";
export type BasicCheck = { id: string; label: string; state: BasicState; value: string };

/** Renovate can also be set up in a file at the repo root; Dependabot only lives in .github. */
const RENOVATE_ROOT = ["renovate.json", "renovate.json5", ".renovaterc", ".renovaterc.json"];
/** Pushed within this many days reads as recent. */
export const RECENT_PUSH_DAYS = 90;

export const BASIC_SOURCE = msg("Omnivarus file check");

export function basicChecks(input: {
  details: Pick<RepoDetails, "securityPolicy" | "securityPolicyOrg" | "dependabot" | "root"> | null;
  license: string | null;
  pushedAt: string | null;
  now: number;
}): BasicCheck[] {
  const d = input.details;
  const renovateRoot = (d?.root ?? []).some(
    (e) => e.type === "file" && RENOVATE_ROOT.includes(e.path.toLowerCase()),
  );
  const pushed = input.pushedAt ? Date.parse(input.pushedAt) : NaN;
  const days = Number.isFinite(pushed)
    ? Math.max(0, Math.floor((input.now - pushed) / 86_400_000))
    : null;
  return [
    {
      id: "policy",
      label: msg("Security policy"),
      state: d ? (d.securityPolicy ? "found" : "none") : "unknown",
      value: !d
        ? msg("Not read yet")
        : d.securityPolicy
          ? d.securityPolicyOrg
            ? msg("Owner-wide default")
            : msg("SECURITY.md found")
          : msg("No evidence found"),
    },
    {
      id: "license",
      label: msg("License"),
      state: input.license ? "found" : "none",
      value: input.license ? licenseLabel(input.license) : msg("No evidence found"),
    },
    {
      id: "updates",
      label: msg("Dependency updates"),
      state: d ? (d.dependabot || renovateRoot ? "found" : "none") : "unknown",
      value: !d
        ? msg("Not read yet")
        : d.dependabot || renovateRoot
          ? msg("Dependabot or Renovate set up")
          : msg("No evidence found"),
    },
    {
      id: "push",
      label: msg("Last push"),
      state: days === null ? "unknown" : days <= RECENT_PUSH_DAYS ? "found" : "none",
      value: days === null ? msg("Unknown") : String(days),
    },
  ];
}
