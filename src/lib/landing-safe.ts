// Home "Is it safe?" checklist: only fields the landing overview already loads for a list row.
// Scorecard and the star check are live reads and are never stored, so they stay off this list.
// details and flag_reasons are stored on the repo, but loadOverview does not select them.
import { msg } from "@/i18n/messages";
import { basicChecks, type BasicState } from "@/lib/basic-checks";

export type SafeState = "found" | "none" | "unknown";

export type SafeCheck = {
  id: string;
  label: string;
  state: SafeState;
  note: string;
  days?: string;
};

export type SafeRepo = {
  flagged: boolean;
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
    details: null,
    license: repo.license,
    pushedAt: repo.pushed_at,
    now,
  });
  return [
    {
      id: "guard",
      label: msg("Malware guard"),
      state: repo.flagged ? "found" : "none",
      note: repo.flagged
        ? msg("A stored flag means look closer.")
        : msg("No stored flag. A clean result is not a guarantee."),
    },
    ...basics.map((c) => ({
      id: c.id,
      label: c.label,
      state: STATE_FROM_BASIC[c.state],
      note: c.id === "push" && c.state !== "unknown" ? msg("{days} days since last push") : c.value,
      ...(c.id === "push" && c.state !== "unknown" ? { days: c.value } : {}),
    })),
  ];
}

export function safeStateLabel(state: SafeState): string {
  if (state === "found") return msg("Found");
  if (state === "none") return msg("Not found");
  return msg("Not checked");
}
