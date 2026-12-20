import { WARMUP_DAYS } from "@/lib/early";
import { formatCompact, timeAgo } from "@/lib/signals";
import { englishT, type Translate } from "@/i18n/format";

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

export function heroReasons(
  r: HeroFacts,
  now: number,
  t: Translate = englishT,
  tag = "en",
): string[] {
  const out: string[] = [];
  if (r.v24h_measured && (r.gain_24h ?? 0) > 0) {
    out.push(
      t("+{count} stars in the last 24 hours, measured", {
        count: (r.gain_24h ?? 0).toLocaleString("en-US"),
      }),
    );
  } else if ((r.stars_per_day ?? 0) > 0) {
    out.push(
      t("About {count} stars a day over its lifetime (24-hour growth still warming up)", {
        count: formatCompact(r.stars_per_day ?? 0),
      }),
    );
  }
  const days = r.early_days ?? 0;
  if (r.early_score !== null && days >= WARMUP_DAYS) {
    out.push(
      r.early_conf !== null
        ? t("Early Signal {score} of 100, confidence {conf}", {
            score: Math.round(r.early_score),
            conf: Math.round(r.early_conf),
          })
        : t("Early Signal {score} of 100", { score: Math.round(r.early_score) }),
    );
  } else {
    out.push(
      t("Early Signal warming up: {day} of {total} days read", {
        day: Math.min(Math.floor(days), WARMUP_DAYS),
        total: WARMUP_DAYS,
      }),
    );
  }
  if (r.pushed_at) out.push(t("Code last pushed {when}", { when: timeAgo(r.pushed_at, now, tag) }));
  else if (r.forks > 0)
    out.push(t("{count} forks so far", { count: r.forks.toLocaleString("en-US") }));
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
