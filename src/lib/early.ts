// The Early Signal: pure rules for the score, its confidence, the "Called it" outcomes and the
// plain-English "why it's rising" text. The server feeds it stored readings; nothing here fetches.

import { englishT, type Translate } from "@/i18n/format";

/** A call is logged when a repo reaches this score with enough confidence and 7 days of readings. */
export const CALL_THRESHOLD = 70;
export const CALL_MIN_CONFIDENCE = 60;
/** Scores stay "warming up" until a repo has this many days of readings. */
export const WARMUP_DAYS = 7;
/** Below this share of the formula with readings, no number is shown: a score built on one or two signals reads as more certain than it is. */
export const MIN_COVERAGE = 0.5;
/** A call counts as a hit when stars grew at least this much after it. */
export const HIT_7D = 0.1;
export const HIT_30D = 0.25;
/** Repos younger than this are scored against other young repos, not the whole catalogue. */
export const YOUNG_DAYS = 30;
/** A stargazer counts as a notable builder from this many followers. */
export const NOTABLE_FOLLOWERS = 1000;

export const PARTS = [
  { key: "accel", label: "Star acceleration", weight: 30 },
  { key: "forks", label: "Fork jumps", weight: 15 },
  { key: "contributors", label: "New contributors", weight: 15 },
  { key: "heartbeat", label: "Commit heartbeat", weight: 15 },
  { key: "notable", label: "Notable builders", weight: 15 },
  { key: "hn", label: "Hacker News", weight: 10 },
] as const;
export type PartKey = (typeof PARTS)[number]["key"];
/** Each part is 0–1, or null when Omnivarus has no evidence for it yet. */
export type Parts = Record<PartKey, number | null>;

/** Evidence gathered outside the star snapshots. */
export type Ext = {
  hn?: {
    stories: number;
    points: number;
    comments: number;
    latest_at: string | null;
    top_id: string | null;
    top_title: string | null;
  } | null;
  new_contributors?: number | null;
  commits_7d?: number | null;
  notable?: { count: number; sampled: number; names: string[] } | null;
  /** Notable builders who recently started or joined the repo (see builders.ts). */
  moves?: number | null;
};

/** Where young repos stand on one growth measure: the median and the top-10% line (fractions). */
export type YoungBand = { mid: number; top: number };

export type EarlyInput = {
  stars: number;
  forks: number;
  /** Stars and forks 24 hours and 7 days ago, when a reading that old exists. */
  s1: number | null;
  s7: number | null;
  f1: number | null;
  f7: number | null;
  days: number;
  pushedAt: string | null;
  commits7d: number | null;
  ext: Ext | null;
  now: number;
  /**
   * Set for repos under YOUNG_DAYS old: where all young repos stand on 7-day and 24-hour star and
   * fork growth at this reading. Growth then counts only for how far it beats the young median,
   * because any repo that just launched grows fast as a share of its small starting count.
   */
  young?: {
    growth7: YoungBand | null;
    growth1: YoungBand | null;
    forks7: YoungBand | null;
    forks1: YoungBand | null;
  } | null;
};

/** The numbers behind the parts, kept so the dossier can explain the score in words. */
export type Facts = {
  gain24: number | null;
  priorPerDay: number | null;
  growth7: number | null;
  forkGain: number | null;
  forkWindow: "7d" | "24h" | null;
  newContributors: number | null;
  commits7d: number | null;
  daysSincePush: number | null;
  notable: number | null;
  notableNames: string[];
  moves?: number | null;
  hnPoints: number | null;
  hnTitle: string | null;
  hnId: string | null;
  /** Young-repo median 7-day growth this repo was compared with, when it was. */
  youngMedian7?: number | null;
};

export type EarlyResult = { score: number; conf: number; parts: Parts; facts: Facts };

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Credit for a young repo's growth: nothing at or below the young median, full at the young
 * top-10% line, and never more than the usual rule would give (`usual`).
 */
export const youngCredit = (growth: number, band: YoungBand | null | undefined, usual: number) =>
  band ? Math.min(usual, clamp((growth - band.mid) / Math.max(band.top - band.mid, 0.001))) : usual;

export function earlyParts(i: EarlyInput): { parts: Parts; facts: Facts } {
  const gain24 = i.s1 === null ? null : i.stars - i.s1;
  const priorPerDay = i.s1 !== null && i.s7 !== null ? (i.s1 - i.s7) / 6 : null;
  const growth7 = i.s7 !== null && i.s7 > 0 ? (i.stars - i.s7) / i.s7 : null;

  // Star acceleration: today's gain against the usual day, plus how much the repo grew this week.
  let accel: number | null = null;
  if (gain24 !== null && i.s1 !== null) {
    if (priorPerDay !== null && growth7 !== null) {
      const ratio = gain24 >= 5 ? clamp((gain24 / Math.max(priorPerDay, 1) - 1) / 3) : 0;
      // Young repos: growth counts only for how far it beats the young-repo median.
      const g7 = youngCredit(growth7, i.young?.growth7, clamp(growth7 / 0.5));
      accel = 0.6 * ratio + 0.4 * g7;
    } else {
      const g1 = gain24 / Math.max(i.s1, 1);
      accel = gain24 < 5 ? 0 : youngCredit(g1, i.young?.growth1, clamp(g1 / 0.1));
    }
  }

  // Fork jumps: builders copying the code, relative to the forks it already had.
  let forks: number | null = null;
  let forkGain: number | null = null;
  let forkWindow: Facts["forkWindow"] = null;
  if (i.f7 !== null) {
    forkGain = i.forks - i.f7;
    forkWindow = "7d";
    const g = forkGain / Math.max(i.f7, 10);
    forks = forkGain < 3 ? 0 : youngCredit(g, i.young?.forks7, clamp(g / 0.3));
  } else if (i.f1 !== null) {
    forkGain = i.forks - i.f1;
    forkWindow = "24h";
    const g = forkGain / Math.max(i.f1, 10);
    forks = forkGain < 2 ? 0 : youngCredit(g, i.young?.forks1, clamp(g / 0.1));
  }

  const newContributors = i.ext?.new_contributors ?? null;
  const contributors = newContributors === null ? null : clamp(newContributors / 4);

  // Commit heartbeat: commits this week when known, otherwise how recently anything was pushed.
  const commits7d = i.commits7d ?? i.ext?.commits_7d ?? null;
  const daysSincePush = i.pushedAt
    ? Math.max(0, (i.now - new Date(i.pushedAt).getTime()) / 86_400_000)
    : null;
  let heartbeat: number | null = null;
  if (commits7d !== null) heartbeat = clamp(commits7d / 20);
  else if (daysSincePush !== null)
    heartbeat =
      daysSincePush <= 2 ? 0.6 : daysSincePush <= 7 ? 0.4 : daysSincePush <= 30 ? 0.15 : 0;

  // Notable builders: well-followed people who starred the repo, plus those who started or joined it.
  const notableCount = i.ext?.notable ? i.ext.notable.count : null;
  const moves = i.ext?.moves ?? null;
  const notable =
    notableCount === null && moves === null
      ? null
      : clamp(((notableCount ?? 0) + (moves ?? 0)) / 3);

  // Hacker News: points on stories linking to the repo; stories older than two weeks count for less.
  const h = i.ext?.hn;
  let hn: number | null = null;
  if (h) {
    const ageDays = h.latest_at ? (i.now - new Date(h.latest_at).getTime()) / 86_400_000 : Infinity;
    hn = clamp(h.points / 150) * (ageDays <= 14 ? 1 : 0.3);
  }

  return {
    parts: { accel, forks, contributors, heartbeat, notable, hn },
    facts: {
      gain24,
      priorPerDay,
      growth7,
      forkGain,
      forkWindow,
      newContributors,
      commits7d,
      daysSincePush: daysSincePush === null ? null : Math.floor(daysSincePush),
      notable: notableCount,
      notableNames: i.ext?.notable?.names ?? [],
      moves,
      hnPoints: h ? h.points : null,
      hnTitle: h?.top_title ?? null,
      hnId: h?.top_id ?? null,
      youngMedian7: i.young?.growth7?.mid ?? null,
    },
  };
}

/** Score 0–100 over the parts that have evidence, and the share of the formula that evidence covers. */
export function earlyScore(parts: Parts): { score: number; coverage: number } {
  let sum = 0;
  let available = 0;
  for (const p of PARTS) {
    const v = parts[p.key];
    if (v === null) continue;
    sum += v * p.weight;
    available += p.weight;
  }
  return {
    score: available === 0 ? 0 : Math.round((sum / available) * 100),
    coverage: available / 100,
  };
}

/** Confidence 0–100: half from how long the repo has been watched (full at 14 days), half from evidence coverage. */
export function earlyConfidence(days: number, coverage: number): number {
  return Math.round(100 * (0.5 * Math.min(days / 14, 1) + 0.5 * coverage));
}

export function computeEarly(i: EarlyInput): EarlyResult {
  const { parts, facts } = earlyParts(i);
  const { score, coverage } = earlyScore(parts);
  return { score, conf: earlyConfidence(i.days, coverage), parts, facts };
}

export type EarlyView =
  | { state: "warming"; day: number }
  | { state: "thin"; coverage: number }
  | {
      state: "ready";
      score: number;
      confidence: number;
      direction: "rising" | "falling" | "steady" | "new";
      band: "Strong" | "Building" | "Quiet";
    };

/** Share of the formula with readings, worked back from the stored confidence (half days watched, half coverage). */
export function coverageOf(conf: number, days: number): number {
  return Math.max(0, Math.min(1, 2 * (conf / 100 - 0.5 * Math.min(days / 14, 1))));
}

/**
 * What a page may show. The score stays hidden until the repo has 7 days of readings, and while less
 * than half of the formula has readings (MIN_COVERAGE). Display only: stored scores and Calls are unchanged.
 */
export function earlyView(r: {
  early_score: number | null;
  early_prev: number | null;
  early_days: number;
  early_conf: number | null;
}): EarlyView {
  if (r.early_score === null || r.early_days < WARMUP_DAYS)
    return { state: "warming", day: Math.min(WARMUP_DAYS - 1, Math.floor(r.early_days)) };
  if (r.early_conf !== null) {
    const coverage = coverageOf(r.early_conf, r.early_days);
    // Rounding in the stored confidence can put an exact 50% a hair under; allow for it.
    if (coverage < MIN_COVERAGE - 0.015) return { state: "thin", coverage };
  }
  const delta = r.early_prev === null ? null : r.early_score - r.early_prev;
  return {
    state: "ready",
    score: r.early_score,
    confidence: r.early_conf ?? 0,
    direction: delta === null ? "new" : delta >= 5 ? "rising" : delta <= -5 ? "falling" : "steady",
    band: r.early_score >= CALL_THRESHOLD ? "Strong" : r.early_score >= 40 ? "Building" : "Quiet",
  };
}

/** A Call graded with no star reading: GitHub no longer served the repo at the mark, so it counts as a miss. */
export function repoGone(starsLater: number | null, checkedAt: string | null | undefined): boolean {
  return starsLater === null && !!checkedAt;
}

/** How a call turned out: stars later against stars at the call. */
/** Fewest stars that count as a hit: the grade rule in whole numbers, so float rounding can't move the line up a star. */
export function targetStars(starsAtCall: number, needed: number): number {
  return starsAtCall + Math.ceil((Math.round(needed * 100) * starsAtCall) / 100);
}

export function callOutcome(
  starsAtCall: number,
  starsLater: number | null,
  needed: number,
  /** When the grade was recorded. Graded with no reading means the repo was gone at the mark: a miss. */
  checkedAt: string | null = null,
): "hit" | "miss" | "pending" {
  if (starsLater === null) return checkedAt ? "miss" : "pending";
  return starsAtCall > 0 && (starsLater - starsAtCall) / starsAtCall >= needed ? "hit" : "miss";
}

/** First real paragraph of a README: no badges, headings, HTML or code. */
export function readmeExcerpt(markdown: string): string | null {
  const text = markdown
    .replace(/```[\s\S]*?```/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]{1,3}/g, "");
  for (const block of text.split(/\n\s*\n/)) {
    const line = block.replace(/\s+/g, " ").trim();
    if (
      line.startsWith("#") ||
      line.startsWith("|") ||
      line.startsWith(">") ||
      /^[-=]{3,}$/.test(line)
    )
      continue;
    if ((line.match(/\p{L}/gu) ?? []).length < 40) continue;
    return line.length > 300 ? `${line.slice(0, 297).trimEnd()}…` : line;
  }
  return null;
}

const n = (v: number) => v.toLocaleString("en-US");

/** Plain-English reasons, strongest evidence first. Only says what the readings show. */
export function whyRising(
  facts: Facts | null,
  parts: Parts | null,
  t: Translate = englishT,
): { title: string; text: string }[] {
  if (!facts || !parts) return [];
  const out: { title: string; text: string; weight: number }[] = [];
  const add = (key: PartKey, title: string, text: string) => {
    const v = parts[key];
    if (v !== null && v > 0)
      out.push({ title, text, weight: v * (PARTS.find((p) => p.key === key)?.weight ?? 0) });
  };
  if (facts.gain24 !== null) {
    const g = Math.max(0, facts.gain24);
    const usual =
      facts.priorPerDay !== null
        ? t(", against about {usual} on a usual day this week", {
            usual: n(Math.max(0, Math.round(facts.priorPerDay))),
          })
        : "";
    const week =
      facts.growth7 !== null
        ? " " + t("It is {pct}% bigger than a week ago.", { pct: Math.round(facts.growth7 * 100) })
        : "";
    add(
      "accel",
      t("Stars are speeding up"),
      (g === 1
        ? t("1 new star in the last 24 hours{usual}.", { usual })
        : t("{count} new stars in the last 24 hours{usual}.", { count: n(g), usual })) + week,
    );
  }
  if (facts.forkGain !== null) {
    const week = facts.forkWindow === "7d";
    const c = { count: n(facts.forkGain) };
    add(
      "forks",
      t("Builders are copying it"),
      facts.forkGain === 1
        ? week
          ? t(
              "1 new fork in the last 7 days — people are taking the code to build with, not only bookmarking it.",
            )
          : t(
              "1 new fork in the last 24 hours — people are taking the code to build with, not only bookmarking it.",
            )
        : week
          ? t(
              "{count} new forks in the last 7 days — people are taking the code to build with, not only bookmarking it.",
              c,
            )
          : t(
              "{count} new forks in the last 24 hours — people are taking the code to build with, not only bookmarking it.",
              c,
            ),
    );
  }
  if (facts.newContributors !== null) {
    add(
      "contributors",
      t("New people are contributing"),
      facts.newContributors === 1
        ? t("1 author made a first commit in the last two weeks.")
        : t("{count} authors made a first commit in the last two weeks.", {
            count: n(facts.newContributors),
          }),
    );
  }
  if (facts.commits7d !== null) {
    add(
      "heartbeat",
      t("The code is moving"),
      facts.commits7d === 1
        ? t("1 commit landed on the main branch this week.")
        : t("{count} commits landed on the main branch this week.", { count: n(facts.commits7d) }),
    );
  } else if (facts.daysSincePush !== null) {
    add(
      "heartbeat",
      t("The code is moving"),
      facts.daysSincePush === 0
        ? t("Code was pushed today.")
        : facts.daysSincePush === 1
          ? t("Code was last pushed 1 day ago.")
          : t("Code was last pushed {count} days ago.", { count: n(facts.daysSincePush) }),
    );
  }
  if (facts.notable !== null && facts.notable > 0) {
    const names = facts.notableNames.length > 0 ? ` (${facts.notableNames.join(", ")})` : "";
    const followers = n(NOTABLE_FOLLOWERS);
    add(
      "notable",
      t("Notable builders noticed"),
      facts.notable === 1
        ? t("1 recent stargazer has over {followers} followers{names}.", { followers, names })
        : t("{count} recent stargazers have over {followers} followers{names}.", {
            count: n(facts.notable),
            followers,
            names,
          }),
    );
  }
  if (facts.moves) {
    const followers = n(NOTABLE_FOLLOWERS);
    add(
      "notable",
      t("A notable builder moved in"),
      facts.moves === 1
        ? t("1 builder with over {followers} followers recently started or joined this repo.", {
            followers,
          })
        : t(
            "{count} builders with over {followers} followers recently started or joined this repo.",
            { count: n(facts.moves), followers },
          ),
    );
  }
  if (facts.hnPoints !== null && facts.hnPoints > 0) {
    const story = facts.hnTitle ? `“${facts.hnTitle}” — ` : "";
    add(
      "hn",
      t("It reached Hacker News"),
      story +
        (facts.hnPoints === 1
          ? t("1 point across stories linking to this repo.")
          : t("{count} points across stories linking to this repo.", { count: n(facts.hnPoints) })),
    );
  }
  return out.sort((a, b) => b.weight - a.weight).map(({ title, text }) => ({ title, text }));
}

export type HitRecord = {
  calls: number;
  checked7: number;
  hits7: number;
  checked30: number;
  hits30: number;
};

/** Below this many graded calls a percentage overstates what we know, so we show "1 of 1" instead. */
export const MIN_RATE_CALLS = 5;

/** "60%" once enough calls are graded, "1 of 1" before that, null while nothing is graded. */
export function rateText(hits: number, checked: number, tr?: Translate): string | null {
  if (checked <= 0) return null;
  if (checked < MIN_RATE_CALLS) return (tr ?? englishT)("{a} of {b}", { a: hits, b: checked });
  return `${Math.round((hits / checked) * 100)}%`;
}

/** The running track record: only calls old enough to have been checked count toward a rate. */
export function hitRecord(
  calls: {
    stars_at_call: number;
    stars_7d: number | null;
    stars_30d: number | null;
    checked_7d_at?: string | null;
    checked_30d_at?: string | null;
  }[],
): HitRecord {
  const tally = (
    pick: (c: (typeof calls)[number]) => [number | null, string | null | undefined],
    needed: number,
  ) => {
    const done = calls
      .map((c) => {
        const [later, at] = pick(c);
        return callOutcome(c.stars_at_call, later, needed, at ?? null);
      })
      .filter((r) => r !== "pending");
    return [done.length, done.filter((r) => r === "hit").length] as const;
  };
  const [checked7, hits7] = tally((c) => [c.stars_7d, c.checked_7d_at], HIT_7D);
  const [checked30, hits30] = tally((c) => [c.stars_30d, c.checked_30d_at], HIT_30D);
  return { calls: calls.length, checked7, hits7, checked30, hits30 };
}

/** The first day a call can be logged: the warm-up after the first stored reading. */
export function firstCallDay(firstReading: string | null): string | null {
  if (!firstReading) return null;
  return new Date(new Date(firstReading).getTime() + WARMUP_DAYS * 86_400_000).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short", timeZone: "UTC" },
  );
}

/** Where a scored repo stands against the call rules, for the Call board. Pure, so it's tested. */
export type BoardStatus =
  | { kind: "called"; at: string; again: string }
  | { kind: "over" }
  | { kind: "conf"; need: number; evidence: number | null }
  /** confNeed: confidence also short, so reaching the score line alone would not make a call. */
  | { kind: "score"; need: number; confNeed: number | null; evidence: number | null };

/**
 * Points of the 100-point formula that have readings, worked back from the stored confidence and
 * snapped to 5 (every signal's weight is a multiple of 5, so rounding in the stored confidence
 * can't show a share no repo could have). Null when the days watched aren't known.
 */
export function evidencePoints(r: { early_conf: number | null; early_days?: number | null }) {
  if (r.early_conf === null || r.early_days === null || r.early_days === undefined) return null;
  return Math.round(coverageOf(r.early_conf, r.early_days) * 20) * 5;
}

/** A called repo is not called again for this many days; it sits in Already called meanwhile. */
export const NO_REPEAT_DAYS = 30;

export function boardStatus(
  repo: { early_score: number | null; early_conf: number | null; early_days?: number | null },
  lastCallAt: string | null,
  now: number,
): BoardStatus {
  if (lastCallAt) {
    const again = new Date(lastCallAt).getTime() + NO_REPEAT_DAYS * 86_400_000;
    if (again > now)
      return { kind: "called", at: lastCallAt, again: new Date(again).toISOString() };
  }
  const score = repo.early_score ?? 0;
  const conf = repo.early_conf ?? 0;
  if (score < CALL_THRESHOLD) {
    const short = conf < CALL_MIN_CONFIDENCE;
    return {
      kind: "score",
      need: CALL_THRESHOLD - score,
      confNeed: short ? CALL_MIN_CONFIDENCE - conf : null,
      evidence: short ? evidencePoints(repo) : null,
    };
  }
  if (conf < CALL_MIN_CONFIDENCE)
    return { kind: "conf", need: CALL_MIN_CONFIDENCE - conf, evidence: evidencePoints(repo) };
  return { kind: "over" };
}

/** Progress of a call that isn't graded yet: stars now against stars at call, and the share of the
 * 7-day target reached so far (0–1, capped). Never a grade: only the 7- and 30-day readings grade. */
export function callProgress(atCall: number, now: number | null, needed: number) {
  if (now === null || atCall <= 0) return null;
  const change = (now - atCall) / atCall;
  return { change, toTarget: Math.max(0, Math.min(1, change / needed)) };
}

/**
 * The next grade a call is still waiting for: the 7-day one, then the 30-day one, each against the
 * same fixed start (stars at the call). A 7-day hit does not settle day 30. Null once both are graded.
 */
export function nextGrade(c: {
  called_at: string;
  stars_at_call: number;
  stars_7d: number | null;
  stars_30d: number | null;
  checked_7d_at?: string | null;
  checked_30d_at?: string | null;
}): { days: 7 | 30; needed: number; due: number } | null {
  const at = new Date(c.called_at).getTime();
  if (callOutcome(c.stars_at_call, c.stars_7d, HIT_7D, c.checked_7d_at ?? null) === "pending")
    return { days: 7, needed: HIT_7D, due: at + 7 * 86_400_000 };
  if (callOutcome(c.stars_at_call, c.stars_30d, HIT_30D, c.checked_30d_at ?? null) === "pending")
    return { days: 30, needed: HIT_30D, due: at + 30 * 86_400_000 };
  return null;
}

/** "About 3 h" / "About 2 days": how far a repo is from its own 7 days of readings. */
export function untilWarm(days: number): { n: number; unit: "h" | "days" } {
  const hours = Math.max(1, Math.ceil((WARMUP_DAYS - days) * 24));
  return hours < 48 ? { n: hours, unit: "h" } : { n: Math.round(hours / 24), unit: "days" };
}
