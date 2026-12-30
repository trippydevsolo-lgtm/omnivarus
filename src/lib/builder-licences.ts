// Builder profile: the licences declared on this builder's tracked repos, grouped by tier. Uses the
// SPDX id GitHub reported at Omnivarus's latest reading; it does not read licence files, so a repo
// GitHub reports as NOASSERTION counts as Custom here even when its dossier finds a standard text.
import { LICENSE_TIERS, licenseTier, type LicenseTier } from "@/lib/signals";

export type LicenceInput = { full_name: string; license: string | null };

export type LicenceGroup = {
  tier: LicenseTier;
  count: number;
  /** Declared SPDX ids in this tier, most common first. Empty for Custom and Unspecified. */
  ids: { id: string; count: number }[];
  repos: string[];
};

export type BuilderLicences = { repos: number; groups: LicenceGroup[] };

/** One repo is the dossier's job; the panel starts at two. */
export const LICENCES_MIN_REPOS = 2;

export function builderLicences(repos: LicenceInput[]): BuilderLicences | null {
  if (repos.length < LICENCES_MIN_REPOS) return null;
  const byTier = new Map<LicenseTier, { ids: Map<string, number>; repos: string[] }>();
  for (const r of repos) {
    const tier = licenseTier(r.license);
    const g = byTier.get(tier) ?? { ids: new Map<string, number>(), repos: [] as string[] };
    if (r.license && r.license !== "NOASSERTION")
      g.ids.set(r.license, (g.ids.get(r.license) ?? 0) + 1);
    g.repos.push(r.full_name);
    byTier.set(tier, g);
  }
  const groups = [...byTier]
    .map(([tier, g]) => ({
      tier,
      count: g.repos.length,
      ids: [...g.ids]
        .map(([id, count]) => ({ id, count }))
        .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
      repos: g.repos,
    }))
    // Biggest group first; ties keep the usual tier order.
    .sort(
      (a, b) => b.count - a.count || LICENSE_TIERS.indexOf(a.tier) - LICENSE_TIERS.indexOf(b.tier),
    );
  return { repos: repos.length, groups };
}
