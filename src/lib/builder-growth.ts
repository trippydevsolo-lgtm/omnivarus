// Builder profile: stars gained per day across a builder's tracked repos, from saved readings.
// Counted the same way as the sector charts: each repo's last saved reading of a UTC day against
// its last reading of the day before. A repo with no reading on either day adds nothing that day,
// so a newly tracked repo never shows its existing stars as a gain, and lost stars don't cancel gains.
import { addDays, utcDay } from "./sector-history";

export type StarReading = { repo_id: number; taken_at: string; stars: number };

/** Days shown, today included. */
export const GROWTH_DAYS = 7;
/** Fewer measured days than this and the profile shows no daily growth at all. */
export const GROWTH_MIN_DAYS = 3;

export type GrowthDay = {
  day: string;
  /** Stars gained that day, or null when no repo had readings on both days. */
  gained: number | null;
  /** Repos with readings on that day and the day before. */
  repos: number;
  /** Today's bar runs only to the latest reading. */
  today: boolean;
};

export type BuilderGrowth = {
  days: GrowthDay[];
  measuredDays: number;
  /** Sum of the measured days. */
  total: number;
  /** Repos that counted on at least one day. */
  repos: number;
  show: boolean;
};

/** First UTC day whose readings the profile needs: the day before the first bar. */
export function growthFromDay(now: number): string {
  return addDays(utcDay(now), -GROWTH_DAYS);
}

export function builderGrowth(readings: StarReading[], now: number): BuilderGrowth {
  // Last reading of each UTC day, per repo.
  const close = new Map<number, Map<string, { at: number; stars: number }>>();
  for (const r of readings) {
    const at = Date.parse(r.taken_at);
    if (!Number.isFinite(at) || at > now) continue;
    const day = utcDay(at);
    const byDay = close.get(r.repo_id) ?? new Map<string, { at: number; stars: number }>();
    const prev = byDay.get(day);
    if (!prev || at > prev.at) byDay.set(day, { at, stars: Number(r.stars) });
    close.set(r.repo_id, byDay);
  }
  const today = utcDay(now);
  const counted = new Set<number>();
  const days: GrowthDay[] = [];
  for (let i = GROWTH_DAYS - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const before = addDays(day, -1);
    let gained = 0;
    let repos = 0;
    for (const [id, byDay] of close) {
      const a = byDay.get(before);
      const b = byDay.get(day);
      if (!a || !b) continue;
      gained += Math.max(0, b.stars - a.stars);
      repos += 1;
      counted.add(id);
    }
    days.push({ day, gained: repos > 0 ? gained : null, repos, today: day === today });
  }
  const measured = days.filter((d) => d.gained !== null);
  return {
    days,
    measuredDays: measured.length,
    total: measured.reduce((s, d) => s + (d.gained ?? 0), 0),
    repos: counted.size,
    show: measured.length >= GROWTH_MIN_DAYS,
  };
}
