// Pure rules for the Compare page: plain verdicts and the bus-factor proxy.
import type { LicenseTier } from "./signals";
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

export type CompareInput = {
  name: string;
  /** Momentum from measured windows only; null when no window is measured yet. */
  measured: number | null;
  /** Share of sampled commits by the top author, 0–100; null without commit data. */
  topShare: number | null;
  commits7d: number | null;
  daysSincePush: number | null;
  licenseTier: LicenseTier;
  securityPolicy: boolean | null;
  dependencyUpdates: boolean | null;
  /** Post-quantum readiness score; null when not scanned or no public-key crypto was found. */
  pqScore: number | null;
  /** Lower bound of the estimated time to first run, in minutes; null without root files. */
  setupMinutes: number | null;
};

/** Measured momentum below this is noise, not a lead (the Climbing line in signals.ts). */
export const SPEED_FLOOR = 5;

export type Verdict = { winner: string | null; text: string };

/** Smallest number of authors who together wrote at least half of the sampled commits. */
export function busFactor(counts: number[], sampled: number): number | null {
  if (sampled <= 0 || counts.length === 0) return null;
  let sum = 0;
  const sorted = [...counts].sort((a, b) => b - a);
  for (let i = 0; i < sorted.length; i += 1) {
    sum += sorted[i] ?? 0;
    if (sum * 2 >= sampled) return i + 1;
  }
  return sorted.length;
}

/** First number in a setup time such as "5–15 min". */
export function setupMinutes(time: string): number | null {
  const m = /\d+/.exec(time);
  return m ? Number(m[0]) : null;
}

/** The single best scorer, or null when nobody scores or the top is shared. */
function leader<T>(
  items: T[],
  score: (item: T) => number | null,
): { item: T; score: number } | null {
  const scored = items.flatMap((item) => {
    const s = score(item);
    return s === null ? [] : [{ item, score: s }];
  });
  const best = Math.max(...scored.map((s) => s.score));
  const top = scored.filter((s) => s.score === best);
  return top.length === 1 && top[0] ? top[0] : null;
}

const stabilityPoints = (r: CompareInput) =>
  r.topShare === null || r.commits7d === null
    ? null
    : (r.commits7d > 0 ? 1 : 0) +
      (r.topShare <= 50 ? 1 : 0) +
      (r.daysSincePush !== null && r.daysSincePush <= 30 ? 1 : 0);

const safetyPoints = (r: CompareInput) =>
  r.securityPolicy === null
    ? null
    : (r.licenseTier === "Permissive" ? 1 : 0) +
      (r.securityPolicy ? 1 : 0) +
      (r.dependencyUpdates ? 1 : 0) +
      (r.pqScore !== null && r.pqScore >= 55 ? 1 : 0);

/** One plain sentence each for speed, stability, safety and setup. Ties and missing data are said out loud. */
export function verdicts(
  items: CompareInput[],
): Record<"speed" | "stability" | "safety" | "setup", Verdict> {
  const speed = leader(items, (r) =>
    r.measured !== null && r.measured >= SPEED_FLOOR ? r.measured : null,
  );
  const stability = leader(items, stabilityPoints);
  const safety = leader(items, safetyPoints);
  const setup = leader(items, (r) => (r.setupMinutes === null ? null : -r.setupMinutes));
  const none = (known: boolean, missing: string) =>
    known ? msg("Level: no repo is clearly ahead.") : missing;
  return {
    speed: speed
      ? {
          winner: speed.item.name,
          text: interpolate(msg("{name} is gaining stars fastest on measured growth."), {
            name: speed.item.name,
          }),
        }
      : {
          winner: null,
          text: none(
            items.filter((r) => r.measured !== null && r.measured >= SPEED_FLOOR).length > 1,
            msg("Too early to call: no clear measured growth yet."),
          ),
        },
    stability: stability
      ? {
          winner: stability.item.name,
          text: interpolate(
            msg(
              "{name} looks steadiest: {score} of 3 for recent commits, shared authorship and a fresh push.",
            ),
            { name: stability.item.name, score: stability.score },
          ),
        }
      : {
          winner: null,
          text: none(
            items.some((r) => stabilityPoints(r) !== null),
            msg("Not enough commit data to judge."),
          ),
        },
    safety: safety
      ? {
          winner: safety.item.name,
          text: interpolate(
            msg(
              "{name} ticks the most safety boxes: {score} of 4 (licence, security policy, dependency updates, post-quantum).",
            ),
            { name: safety.item.name, score: safety.score },
          ),
        }
      : {
          winner: null,
          text: none(
            items.some((r) => safetyPoints(r) !== null),
            msg("Not enough repository data to judge."),
          ),
        },
    setup: setup
      ? {
          winner: setup.item.name,
          text: interpolate(
            msg("{name} should be quickest to run: about {score} minutes to first run."),
            { name: setup.item.name, score: -setup.score },
          ),
        }
      : {
          winner: null,
          text: none(
            items.some((r) => r.setupMinutes !== null),
            msg("No setup files found to judge."),
          ),
        },
  };
}
