// Pure rules shared by pages and tests: license tiers, signal labels and number formatting.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";

export type LicenseTier =
  | "Permissive"
  | "Weak copyleft"
  | "Strong copyleft"
  | "Source-available"
  | "Creative Commons"
  | "Other standard"
  | "Custom"
  | "Unspecified";

export const LICENSE_TIERS: readonly LicenseTier[] = [
  "Permissive",
  msg("Weak copyleft"),
  msg("Strong copyleft"),
  "Source-available",
  msg("Creative Commons"),
  msg("Other standard"),
  "Custom",
  "Unspecified",
];

const PERMISSIVE =
  /^(MIT|MIT-0|Apache-2\.0|BSD-.*|ISC|Unlicense|0BSD|CC0-1\.0|Zlib|BSL-1\.0|WTFPL|Artistic-2\.0|PostgreSQL|NCSA|UPL-1\.0|PSF-2\.0|Python-2\.0|Unicode-.*|X11|libpng-2\.0)$/i;
const WEAK = /^(LGPL-.*|MPL-.*|EPL-.*|CDDL-.*|OFL-.*|MS-RL|CECILL-C)$/i;
// Made for content (docs, data, art), not code. CC0 is a public-domain dedication and stays Permissive.
const CREATIVE_COMMONS = /^CC-BY(-[A-Z]+)*-\d\.\d(-[A-Z]+)?$/i;
const STRONG = /^(GPL-.*|AGPL-.*|OSL-.*|EUPL-.*)$/i;
const SOURCE_AVAILABLE = /^(BUSL-.*|SSPL-.*|Elastic-.*|PolyForm-.*)$/i;

/**
 * First-pass grouping of a declared SPDX identifier. Not legal advice.
 * Custom: a license file exists but GitHub cannot match it to a standard license (it answers
 * NOASSERTION). Creative Commons: a CC Attribution family license (CC0 is Permissive).
 * Other standard: a real SPDX id outside the groups here. Unspecified: no license file.
 */
export function licenseTier(spdx: string | null | undefined): LicenseTier {
  if (!spdx) return "Unspecified";
  if (spdx === "NOASSERTION") return "Custom";
  if (PERMISSIVE.test(spdx)) return "Permissive";
  if (WEAK.test(spdx)) return msg("Weak copyleft");
  if (STRONG.test(spdx)) return msg("Strong copyleft");
  if (SOURCE_AVAILABLE.test(spdx)) return "Source-available";
  if (CREATIVE_COMMONS.test(spdx)) return msg("Creative Commons");
  return msg("Other standard");
}

/** Plain words for a declared license. NOASSERTION is GitHub's answer when a license file exists but matches no standard license. */
export function licenseLabel(spdx: string | null | undefined): string {
  if (!spdx) return msg("No license file found");
  if (spdx === "NOASSERTION") return msg("Custom license: not a standard one GitHub can name");
  return interpolate(msg("Declared license: {spdx}"), { spdx });
}

/** NC and ND Creative Commons variants forbid commercial use or changes; say so beside the tier. */
export function creativeCommonsNote(spdx: string | null | undefined): string | null {
  if (!spdx || !CREATIVE_COMMONS.test(spdx)) return null;
  const parts: string[] = [];
  if (/-NC/i.test(spdx)) parts.push(msg("no commercial use"));
  if (/-ND/i.test(spdx)) parts.push(msg("no changed versions"));
  if (/-SA/i.test(spdx)) parts.push(msg("changes must use the same license"));
  const base = msg("Creative Commons licenses are written for content, not code");
  return parts.length
    ? interpolate(msg("{base}. This one: {join}."), { base, join: parts.join(", ") })
    : interpolate(msg("{base}. This one only asks for credit."), { base });
}

/** The short form for tables and tiles: the SPDX id, "Custom", or "None found". Never the raw NOASSERTION. */
export function licenseShort(spdx: string | null | undefined): string {
  if (!spdx) return msg("None found");
  return spdx === "NOASSERTION" ? "Custom" : spdx;
}

/** momentum = 3·v_1h + 1.5·v_24h + 0.5·v_7d (the database computes the stored value the same way). */
export function momentumScore(v1h: number, v24h: number, v7d: number): number {
  return 3 * v1h + 1.5 * v24h + 0.5 * v7d;
}

export type SignalLabel = "BREAKOUT" | "CLIMBING" | "STEADY" | "COOLING";

type Windows = { v1h_measured: boolean; v24h_measured: boolean; v7d_measured: boolean };

/**
 * A repo with zero stars and no measured window has no growth evidence. The lifetime-rate
 * fallback (window ÷ age) would still give it a large ≈ estimate, so it counts as warming up.
 */
export function hasGrowthEvidence(r: Windows & { stars: number }): boolean {
  return r.stars > 0 || r.v1h_measured || r.v24h_measured || r.v7d_measured;
}

/** Drops the lifetime-rate estimates and momentum of a repo with no growth evidence. */
export function withoutStarlessEstimates<
  T extends Windows & { stars: number; v1h: number; v24h: number; v7d: number; momentum: number },
>(r: T): T {
  return hasGrowthEvidence(r) ? r : { ...r, v1h: 0, v24h: 0, v7d: 0, momentum: 0 };
}

/** Momentum counted from measured windows only; windows that are still estimates contribute nothing. */
export function measuredMomentum(r: {
  v1h: number;
  v1h_measured: boolean;
  v24h: number;
  v24h_measured: boolean;
  v7d: number;
  v7d_measured: boolean;
}): number {
  return momentumScore(
    r.v1h_measured ? r.v1h : 0,
    r.v24h_measured ? r.v24h : 0,
    r.v7d_measured ? r.v7d : 0,
  );
}

/**
 * Labels a repository's movement. Cooling needs a measured 24h window that went down.
 * Breakout needs measured growth: the measured windows alone must reach 25. A high score that
 * rests on estimates is Climbing at most. (sector_breakdown in the database counts the same way.)
 * A repo with no stars and no measured window is Steady: it has no growth evidence at all.
 */
export function classifySignal(r: {
  stars?: number;
  momentum: number;
  v1h: number;
  v1h_measured: boolean;
  v24h: number;
  v24h_measured: boolean;
  v7d: number;
  v7d_measured: boolean;
}): SignalLabel {
  if (r.v24h_measured && r.v24h < 0) return "COOLING";
  if (r.stars !== undefined && !hasGrowthEvidence({ ...r, stars: r.stars })) return "STEADY";
  if (measuredMomentum(r) >= 25) return "BREAKOUT";
  if (r.momentum >= 5) return "CLIMBING";
  return "STEADY";
}

/** Stars gained over a window, from the current count and that window's growth in percent. */
export function starsGained(stars: number, pct: number): number {
  return pct <= -100 ? 0 : Math.max(0, Math.round(stars - stars / (1 + pct / 100)));
}

export const FEATURED_MIN_MOMENTUM = 50;
export const FEATURED_MIN_GAIN_7D = 250;
export const FEATURED_MIN_GAIN_24H = 25;

/**
 * Featured badge Breakout: stricter than the Breakout label, so a tiny repo can't earn it on percentages alone.
 * All three windows measured, measured momentum 50+, and at least 250 real stars in 7 days and 25 in 24 hours.
 * Returns the stars gained in 7 days (for ranking), or null when the repo doesn't qualify.
 */
export function featuredBreakout(r: {
  stars: number;
  momentum: number;
  v1h: number;
  v1h_measured: boolean;
  v24h: number;
  v24h_measured: boolean;
  v7d: number;
  v7d_measured: boolean;
}): number | null {
  if (!r.v1h_measured || !r.v24h_measured || !r.v7d_measured) return null;
  if (classifySignal(r) !== "BREAKOUT") return null;
  if (measuredMomentum(r) < FEATURED_MIN_MOMENTUM) return null;
  const gain7d = starsGained(r.stars, r.v7d);
  if (gain7d < FEATURED_MIN_GAIN_7D) return null;
  if (starsGained(r.stars, r.v24h) < FEATURED_MIN_GAIN_24H) return null;
  return gain7d;
}

/** Velocity as text. Estimates (no stored snapshot old enough yet) carry a ≈ prefix. */
export function formatVelocity(value: number, measured: boolean): string {
  const abs = Math.abs(value);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${measured ? "" : "≈"}${sign}${abs.toFixed(digits)}%`;
}

/**
 * A short count for tight spots: 1.5K, 23K, 1.2M. Always rounded down, so a short count never
 * shows more than the real number (1,555 is 1.5K, not 1.6K). Integer steps, so no float drift.
 * Evidence shows the exact count instead; pages pair this with it via <Count>.
 */
/** The exact count, en-US, for places with no page language and no hover (share images). */
export const exactCount = (n: number) => Math.round(n).toLocaleString("en-US");

export function formatCompact(n: number): string {
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (a >= 10_000_000) return `${sign}${Math.floor(a / 1_000_000)}M`;
  if (a >= 1_000_000) return `${sign}${(Math.floor(a / 100_000) / 10).toFixed(1)}M`;
  if (a >= 100_000) return `${sign}${Math.floor(a / 1_000)}K`;
  if (a >= 1_000) return `${sign}${(Math.floor(a / 100) / 10).toFixed(1)}K`;
  return `${sign}${Math.round(a)}`;
}

/** Forks relative to stars, as a percentage. An audience-shape clue, not proof of use. */
export function builderRatio(stars: number, forks: number): number {
  return stars > 0 ? (forks / stars) * 100 : 0;
}

/** "5m ago" in English; other languages use the browser's own wording for the picked language (tag). */
export function timeAgo(iso: string | null, now: number, tag = "en"): string {
  if (!iso) return tag === "en" ? "never" : "—";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (tag !== "en") {
    const f = new Intl.RelativeTimeFormat(tag, { numeric: "always", style: "narrow" });
    if (s < 60) return f.format(-s, "second");
    if (s < 3600) return f.format(-Math.floor(s / 60), "minute");
    if (s < 86400) return f.format(-Math.floor(s / 3600), "hour");
    return f.format(-Math.floor(s / 86400), "day");
  }
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** One decimal place, without a "-0.0": a score that rounds to zero reads 0.0. */
export function fixed1(n: number): string {
  const s = n.toFixed(1);
  return s === "-0.0" ? "0.0" : s;
}

/**
 * Momentum as pages show it. A repo with no growth evidence has no score yet, so this is null
 * and the page reads "warming up" instead of 0.0.
 */
export function shownMomentum(r: Windows & { stars: number; momentum: number }): number | null {
  return hasGrowthEvidence(r) ? r.momentum : null;
}

/** One-decimal momentum, or null while the repo is still warming up. */
export function formatMomentum(r: Windows & { stars: number; momentum: number }): string | null {
  const m = shownMomentum(r);
  return m === null ? null : fixed1(m);
}
