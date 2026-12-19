import { WARMUP_DAYS } from "@/lib/early";
import { formatCompact, timeAgo } from "@/lib/signals";

// Plain-words reasons for the home hero's dossier card. Built only from fields
// Omnivarus has recorded for the repo, never from guesses. Pure, so it is tested.

export type HeroFacts = {
  stars: number;
  forks: number;
  gain_24h: number | null;
  v24h_measured: boolean;
  stars_per_day: number | null;
  early_score: number | null;
  early_conf: number | null;
  early_days: number | null;
  pushed_at: string | null;
};

export function heroReasons(r: HeroFacts, now: number): string[] {
  const out: string[] = [];
  if (r.v24h_measured && (r.gain_24h ?? 0) > 0) {
    out.push(`+${(r.gain_24h ?? 0).toLocaleString("en-US")} stars in the last 24 hours, measured`);
  } else if ((r.stars_per_day ?? 0) > 0) {
    out.push(
      `About ${formatCompact(r.stars_per_day ?? 0)} stars a day over its lifetime (24-hour growth still warming up)`,
    );
  }
  const days = r.early_days ?? 0;
  if (r.early_score !== null && days >= WARMUP_DAYS) {
    out.push(
      `Early Signal ${Math.round(r.early_score)} of 100` +
        (r.early_conf !== null ? `, confidence ${Math.round(r.early_conf)}` : ""),
    );
  } else {
    out.push(
      `Early Signal warming up: ${Math.min(Math.floor(days), WARMUP_DAYS)} of ${WARMUP_DAYS} days read`,
    );
  }
  if (r.pushed_at) out.push(`Code last pushed ${timeAgo(r.pushed_at, now)}`);
  else if (r.forks > 0) out.push(`${r.forks.toLocaleString("en-US")} forks so far`);
  return out.slice(0, 3);
}

/** Chart path for the card's star line: points scaled into a w×h box, plus the closed area under it. */
export function starPath(
  points: number[],
  w: number,
  h: number,
): { line: string; area: string } | null {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min;
  const xy = points.map((v, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = span === 0 ? h / 2 : h - 4 - ((v - min) / span) * (h - 8);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const line = `M${xy.join("L")}`;
  return { line, area: `${line}V${h}H0Z` };
}
