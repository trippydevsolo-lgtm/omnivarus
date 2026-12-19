// Pure helpers for the guided scanner flow, kept out of the page so they are testable.
export type ScanStep = "choose" | "scan" | "read" | "share";
export type StepState = "done" | "now" | "todo";

export const SCAN_STEPS: { id: ScanStep; label: string }[] = [
  { id: "choose", label: "Pick a repo" },
  { id: "scan", label: "Scan it" },
  { id: "read", label: "Read the report" },
  { id: "share", label: "Share it" },
];

/** Where the visitor stands: no repo yet, a repo without a report, or a report on screen. */
export function currentStep(hasTarget: boolean, hasReport: boolean): ScanStep {
  if (!hasTarget) return "choose";
  if (!hasReport) return "scan";
  return "read";
}

export function stepStates(now: ScanStep): Record<ScanStep, StepState> {
  const order = SCAN_STEPS.map((s) => s.id);
  const at = order.indexOf(now);
  return Object.fromEntries(
    order.map((id, i) => [id, i < at ? "done" : i === at ? "now" : "todo"]),
  ) as Record<ScanStep, StepState>;
}

/** Repos to try. All are on the Q-Day leaderboard list, which rescans them weekly, so a report is usually on file. Links only. */
export const SCAN_EXAMPLES = [
  "open-quantum-safe/liboqs",
  "rustls/rustls",
  "openssl/openssl",
  "tailscale/tailscale",
  "jedisct1/libsodium",
] as const;

/** A Markdown line for READMEs, issues and chats. */
export function shareMarkdown(fullName: string, grade: string, url: string) {
  return `[${fullName}: ${grade} on the Omnivarus post-quantum scanner](${url})`;
}

export function shareText(fullName: string, grade: string, score: number | null) {
  return score === null
    ? `${fullName} on the Omnivarus post-quantum scanner: ${grade}.`
    : `${fullName} scores ${score}/100 (${grade}) on the Omnivarus post-quantum scanner.`;
}
