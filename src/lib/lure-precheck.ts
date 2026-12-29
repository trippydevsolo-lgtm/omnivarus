// Lure precheck: the fresh-account lure check needs the owner's account age and the repo's commit count, which are
// only stored once someone opens the dossier. Fresh repos that already look like a lure from what the hourly
// readings store (brand-new repo, homepage on the owner's own GitHub Pages site, a star spike or pace) get those two
// facts read directly, a few each hour, so a lure network is not left listed until a visitor opens each one.
// Fresh spiky repos with no such homepage get their top level and README read instead, for the README download
// check (a documents-only repo whose README links straight to a program or archive file).
// Picking never flags anything: only lureFlag or readmeDownload on the read facts can.
import {
  LURE_AVG_GAIN,
  NEW_ACCOUNT_DAYS,
  SPIKE_GAIN_24H,
  isHidden,
  ownPagesHomepage,
  starPace,
  type GuardFlag,
} from "./guard";

/** Repos read per hour. Two GitHub calls each. */
export const LURE_PRECHECK_LIMIT = 4;
/** Repos read per hour for the README download check. Three GitHub calls each (top level, README, owner). */
export const DOWNLOAD_PRECHECK_LIMIT = 3;
/** A repo read this recently is not read again. */
export const LURE_PRECHECK_AGAIN_MS = 7 * 86_400_000;
/** Each GitHub read is cut off after this. */
export const LURE_PRECHECK_CALL_MS = 1500;
/** The most of the guard step's budget the precheck may use; the wording pass gets the rest. */
export const LURE_PRECHECK_STEP_MS = 2500;
/** The precheck only starts when the guard step has at least this much of its budget left. */
export const LURE_PRECHECK_MIN_LEFT_MS = 2000;

export type PrecheckRepo = {
  id: number;
  full_name: string;
  homepage: string | null;
  gain_24h: number | null;
  stars: number | null;
  repo_created_at: string | null;
  flag_reasons: unknown;
  details: unknown;
};

const DAY = 86_400_000;

/** True when the stored details already hold what the lure check needs. */
export function hasLureFacts(details: unknown): boolean {
  const d = details as { owner?: { since?: string } | null; commits?: { sampled?: number } } | null;
  return Boolean(d && d.owner?.since && typeof d.commits?.sampled === "number");
}

/**
 * Listed repos under NEW_ACCOUNT_DAYS old with no stored lure facts, a homepage on the owner's own GitHub Pages site,
 * and a one-day spike or an average pace that counts as one. Not read in the last 7 days. Most stars first.
 */
export function lurePrecheckPick<T extends PrecheckRepo>(
  repos: T[],
  readAt: Map<number, number>,
  now: number,
  limit = LURE_PRECHECK_LIMIT,
): T[] {
  return repos
    .filter((r) => {
      const stored = Array.isArray(r.flag_reasons) ? (r.flag_reasons as GuardFlag[]) : [];
      if (isHidden(stored) || hasLureFacts(r.details)) return false;
      const made = r.repo_created_at ? Date.parse(r.repo_created_at) : Number.NaN;
      if (!Number.isFinite(made)) return false;
      const ageDays = Math.floor((now - made) / DAY);
      if (ageDays < 0 || ageDays >= NEW_ACCOUNT_DAYS) return false;
      if (!ownPagesHomepage(r.homepage, r.full_name)) return false;
      const pace = starPace(r.stars, ageDays);
      const spiky =
        (r.gain_24h != null && r.gain_24h >= SPIKE_GAIN_24H) ||
        (pace != null && pace >= LURE_AVG_GAIN);
      if (!spiky) return false;
      const last = readAt.get(r.id);
      return last === undefined || now - last >= LURE_PRECHECK_AGAIN_MS;
    })
    .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0) || a.id - b.id)
    .slice(0, limit);
}

/** True when the stored dossier details already hold the top level and README check. */
export function hasDownloadFacts(details: unknown): boolean {
  const d = details as { root?: unknown } | null;
  return Boolean(d && Array.isArray(d.root));
}

/**
 * Listed repos under NEW_ACCOUNT_DAYS old with no stored dossier details, no homepage on the owner's own GitHub Pages
 * site (those go through lurePrecheckPick), and a one-day spike or an average pace that counts as one. Not read in
 * the last 7 days. Most stars first.
 */
export function downloadPrecheckPick<T extends PrecheckRepo>(
  repos: T[],
  readAt: Map<number, number>,
  now: number,
  limit = DOWNLOAD_PRECHECK_LIMIT,
): T[] {
  return repos
    .filter((r) => {
      const stored = Array.isArray(r.flag_reasons) ? (r.flag_reasons as GuardFlag[]) : [];
      if (isHidden(stored) || hasDownloadFacts(r.details)) return false;
      if (ownPagesHomepage(r.homepage, r.full_name)) return false;
      const made = r.repo_created_at ? Date.parse(r.repo_created_at) : Number.NaN;
      if (!Number.isFinite(made)) return false;
      const ageDays = Math.floor((now - made) / DAY);
      if (ageDays < 0 || ageDays >= NEW_ACCOUNT_DAYS) return false;
      const pace = starPace(r.stars, ageDays);
      const spiky =
        (r.gain_24h != null && r.gain_24h >= SPIKE_GAIN_24H) ||
        (pace != null && pace >= LURE_AVG_GAIN);
      if (!spiky) return false;
      const last = readAt.get(r.id);
      return last === undefined || now - last >= LURE_PRECHECK_AGAIN_MS;
    })
    .sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0) || a.id - b.id)
    .slice(0, limit);
}
