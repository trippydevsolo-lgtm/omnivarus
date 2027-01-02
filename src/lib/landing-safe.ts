// Home "Is it safe?" checklist: the radar row plus the stored file checks loadOverview reads for
// the one example repo (security policy, Dependabot, root files). Scorecard and the star check are
// live reads and are never stored, so they stay off this list.
import { msg } from "@/i18n/messages";
import { basicChecks, type BasicState } from "@/lib/basic-checks";
import type { RepoDetails } from "@/lib/radar.server";

export type SafeState = "found" | "none" | "unknown";

export type SafeCheck = {
  id: string;
  label: string;
  state: SafeState;
  note: string;
  /** Own wording for the state, where Found / Not found would mislead (the malware guard). */
  stateLabel?: string;
  days?: string;
};

export type SafeDetails = Pick<
  RepoDetails,
  "securityPolicy" | "securityPolicyOrg" | "dependabot" | "root"
>;

export type SafeRepo = {
  flagged: boolean;
  /** Stored file checks; null until the repo's details were read, which shows "Not read yet". */
  details?: SafeDetails | null;
  license: string | null;
  pushed_at: string | null;
};

const STATE_FROM_BASIC: Record<BasicState, SafeState> = {
  found: "found",
  none: "none",
  unknown: "unknown",
};

/** Checklist for one already-loaded radar row. Never fetches, never words a clean result as safe. */
export function landingSafeChecks(repo: SafeRepo, now: number): SafeCheck[] {
  const basics = basicChecks({
    details: repo.details ?? null,
    license: repo.license,
    pushedAt: repo.pushed_at,
    now,
  });
  return [
    {
      id: "guard",
      label: msg("Malware guard"),
      state: repo.flagged ? "found" : "none",
      // "Not found" next to "Malware guard" reads as if there were no guard: say what it found.
      stateLabel: repo.flagged ? msg("Flagged") : msg("No flags"),
      note: repo.flagged
        ? msg("A stored flag means look closer.")
        : msg("No stored flag. A clean result is not a guarantee."),
    },
    ...basics.map((c) => ({
      id: c.id,
      label: c.label,
      state: STATE_FROM_BASIC[c.state],
      note: c.id === "push" && c.state !== "unknown" ? pushNote(c.value) : c.value,
      ...(c.id === "push" && c.state !== "unknown" && Number(c.value) > 1 ? { days: c.value } : {}),
    })),
  ];
}

/** "Pushed today" and "Pushed yesterday" read better than 0 and 1 days. */
function pushNote(days: string): string {
  if (days === "0") return msg("Pushed today");
  if (days === "1") return msg("Pushed yesterday");
  return msg("{days} days since last push");
}

/** The word shown for a check's state: its own wording when it has one. */
export function safeCheckStateLabel(check: Pick<SafeCheck, "state" | "stateLabel">): string {
  return check.stateLabel ?? safeStateLabel(check.state);
}

export function safeStateLabel(state: SafeState): string {
  if (state === "found") return msg("Found");
  if (state === "none") return msg("Not found");
  return msg("Not checked");
}
