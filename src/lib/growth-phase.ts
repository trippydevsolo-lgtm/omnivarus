import { msg } from "@/i18n/messages";

/**
 * Growth phase from measured readings only (display-only, score-neutral: never feeds scores,
 * Early Signal, Calls, Breakout or flags). A day's level is its highest stored star reading; a
 * day's gain is that level minus the previous day's. Only full UTC days count: today is left out,
 * and a gap day breaks the run so no gain is ever inferred.
 */
export type Phase = "spike" | "second-wind" | "cooling" | "steady";
export type PhaseResult =
  | { phase: Phase; gains: number[]; detail: PhaseDetail }
  | { phase: null; gains: number[]; reason: "few-days" | "few-stars" | "unclear"; have: number };
export type PhaseDetail =
  | { kind: "spike"; ratio: number }
  | { kind: "second-wind"; from: number; to: number }
  | { kind: "cooling"; falls: number; of: number; from: number; to: number }
  | { kind: "steady"; days: number; within: number };

export const PHASE_MIN_DAYS = 5;
/** A window whose biggest daily gain is under this has too little movement to read. */
export const PHASE_MIN_GAIN = 10;
/** Spike: the latest day is at least this many times the median of the 7 days before it. */
export const SPIKE_RATIO = 3;
/** Cooling: of the last 5 day-to-day changes at least 4 fall, and the median of the last 3 days is at most 60% of the 3 before, so one blip day doesn't end it. */
export const COOL_FALLS = 4;
export const COOL_SHARE = 0.6;
/** Steady: the last 7 days all sit within 35% of their own median. */
export const STEADY_DAYS = 7;
export const STEADY_BAND = 0.35;
/** Second wind: two rises in a row, ending at least 1.5× the low point, after that low had cooled to 60% of the peak before it. */
export const WIND_RISE = 1.5;

export const PHASE_LABEL: Record<Phase, string> = {
  spike: msg("Spike"),
  "second-wind": msg("Second wind"),
  cooling: msg("Cooling"),
  steady: msg("Steady"),
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Gains for the latest unbroken run of full UTC days, oldest first, at most 14. */
export function dailyGains(points: { taken_at: string; stars: number }[], now: number): number[] {
  const today = new Date(now).toISOString().slice(0, 10);
  const top = new Map<string, number>();
  for (const p of points) {
    const day = p.taken_at.slice(0, 10);
    if (day >= today) continue;
    top.set(day, Math.max(top.get(day) ?? -Infinity, p.stars));
  }
  const days = [...top.keys()].sort();
  const gains: number[] = [];
  for (let i = days.length - 1; i > 0 && gains.length < 14; i--) {
    const gap = (Date.parse(days[i]!) - Date.parse(days[i - 1]!)) / 86_400_000;
    if (gap !== 1) break;
    gains.unshift(top.get(days[i]!)! - top.get(days[i - 1]!)!);
  }
  return gains;
}

export function phaseFromGains(gains: number[]): PhaseResult {
  const n = gains.length;
  if (n < PHASE_MIN_DAYS) return { phase: null, gains, reason: "few-days", have: n };
  if (Math.max(...gains) < PHASE_MIN_GAIN)
    return { phase: null, gains, reason: "few-stars", have: n };
  const last = gains[n - 1]!;

  const before = median(gains.slice(-8, -1));
  if (last >= PHASE_MIN_GAIN && last >= SPIKE_RATIO * Math.max(1, before))
    return { phase: "spike", gains, detail: { kind: "spike", ratio: last / Math.max(1, before) } };

  if (n >= 6) {
    const a = gains[n - 3]!;
    const b = gains[n - 2]!;
    const head = gains.slice(0, -2);
    const low = Math.min(...head.slice(-4));
    const lowAt = head.lastIndexOf(low);
    const peak = Math.max(...head.slice(0, lowAt + 1));
    if (b > a && last > b && last >= WIND_RISE * Math.max(1, low) && low <= COOL_SHARE * peak)
      return {
        phase: "second-wind",
        gains,
        detail: { kind: "second-wind", from: low, to: last },
      };
  }

  const tail = gains.slice(-6);
  let falls = 0;
  for (let i = 1; i < tail.length; i++) if (tail[i]! < tail[i - 1]!) falls++;
  const early = median(tail.slice(0, 3));
  const late = median(tail.slice(3));
  if (tail.length === 6 && falls >= COOL_FALLS && late <= COOL_SHARE * early)
    return {
      phase: "cooling",
      gains,
      detail: { kind: "cooling", falls, of: 5, from: early, to: late },
    };

  if (n >= STEADY_DAYS) {
    const week = gains.slice(-STEADY_DAYS);
    const mid = median(week);
    if (mid >= PHASE_MIN_GAIN && week.every((g) => Math.abs(g - mid) <= STEADY_BAND * mid))
      return {
        phase: "steady",
        gains,
        detail: { kind: "steady", days: STEADY_DAYS, within: STEADY_BAND * 100 },
      };
  }
  return { phase: null, gains, reason: "unclear", have: n };
}

export const growthPhase = (points: { taken_at: string; stars: number }[], now: number) =>
  phaseFromGains(dailyGains(points, now));
