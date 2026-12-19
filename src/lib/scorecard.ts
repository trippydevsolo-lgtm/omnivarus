// OpenSSF Scorecard: supply-chain grades from the free public API (api.securityscorecards.dev).
// Pure helpers only; the fetch lives in scorecard.server.ts. Scorecard grades are shown beside
// Omnivarus's own numbers and never feed momentum, Early Signal, Calls or the Q-Day score.

export type ScorecardCheck = { name: string; score: number; reason: string };

export type Scorecard =
  | {
      status: "ok";
      score: number;
      date: string;
      version: string | null;
      commit: string | null;
      checks: ScorecardCheck[];
    }
  | { status: "not-scanned" }
  | { status: "error" };

/** The checks that are about the software supply chain, in the order the dossier shows them. */
export const SUPPLY_CHECKS: { name: string; label: string; what: string }[] = [
  {
    name: "Dangerous-Workflow",
    label: "Safe CI workflows",
    what: "No GitHub Actions patterns that let outside code run with write access.",
  },
  {
    name: "Token-Permissions",
    label: "Least-privilege tokens",
    what: "CI tokens are read-only unless a job needs more.",
  },
  {
    name: "Pinned-Dependencies",
    label: "Pinned dependencies",
    what: "Build tools and actions are pinned to exact versions or hashes.",
  },
  {
    name: "Signed-Releases",
    label: "Signed releases",
    what: "Release files come with signatures or provenance.",
  },
  {
    name: "Branch-Protection",
    label: "Branch protection",
    what: "The main branch blocks force-pushes and unreviewed changes.",
  },
  {
    name: "Code-Review",
    label: "Code review",
    what: "Recent changes were reviewed by someone other than the author.",
  },
  {
    name: "Binary-Artifacts",
    label: "No checked-in binaries",
    what: "No compiled files committed to the repository.",
  },
  {
    name: "Vulnerabilities",
    label: "No open known vulnerabilities",
    what: "No unfixed OSV advisories for the project or its dependencies.",
  },
  {
    name: "SBOM",
    label: "SBOM published",
    what: "A software bill of materials is published with releases.",
  },
  {
    name: "Packaging",
    label: "Published by CI",
    what: "Packages are built and published from CI.",
  },
];

/** Older than this, the dossier says the reading may be out of date. Scorecard rescans weekly. */
export const STALE_DAYS = 30;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Turns the API's JSON into a Scorecard, or null when the shape is not what we expect. */
export function parseScorecard(json: unknown): Scorecard | null {
  if (!json || typeof json !== "object") return null;
  const o = json as { score?: unknown; date?: unknown; scorecard?: unknown; checks?: unknown };
  const score = num(o.score);
  const date = typeof o.date === "string" ? o.date.slice(0, 10) : null;
  if (score === null || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const sc = (o.scorecard ?? {}) as { version?: unknown; commit?: unknown };
  const checks = Array.isArray(o.checks)
    ? o.checks.flatMap((c): ScorecardCheck[] => {
        if (!c || typeof c !== "object") return [];
        const r = c as { name?: unknown; score?: unknown; reason?: unknown };
        const s = num(r.score);
        if (typeof r.name !== "string" || s === null) return [];
        return [
          {
            name: r.name,
            score: s,
            reason: typeof r.reason === "string" ? r.reason.slice(0, 300) : "",
          },
        ];
      })
    : [];
  return {
    status: "ok",
    score: Math.max(0, Math.min(10, score)),
    date,
    version: typeof sc.version === "string" ? sc.version.slice(0, 20) : null,
    commit: typeof sc.commit === "string" ? sc.commit.slice(0, 40) : null,
    checks,
  };
}

export type CheckView = {
  name: string;
  label: string;
  what: string;
  /** null when Scorecard could not decide (score -1) or did not run the check. */
  score: number | null;
  state: "pass" | "partial" | "fail" | "unknown";
};

/** The supply-chain checks with a plain state each. 8+ pass, 4-7 partial, 0-3 fail, -1 unknown. */
export function supplyChecks(card: Scorecard): CheckView[] {
  const byName = new Map(card.status === "ok" ? card.checks.map((c) => [c.name, c.score]) : []);
  return SUPPLY_CHECKS.map((c) => {
    const raw = byName.get(c.name);
    const score = raw === undefined || raw < 0 ? null : raw;
    const state =
      score === null ? "unknown" : score >= 8 ? "pass" : score >= 4 ? "partial" : "fail";
    return { ...c, score, state };
  });
}

/** Plain band for the overall score. */
export function scorecardBand(score: number): string {
  if (score >= 8) return "Strong";
  if (score >= 6) return "Fair";
  if (score >= 4) return "Weak";
  return "Poor";
}

export function daysOld(date: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(`${date}T00:00:00Z`)) / 86_400_000));
}

export const isStale = (date: string, now = Date.now()) => daysOld(date, now) > STALE_DAYS;

/** The public Scorecard viewer for a repo, for the full report. */
export const viewerUrl = (fullName: string) =>
  `https://scorecard.dev/viewer/?uri=github.com/${fullName}`;
