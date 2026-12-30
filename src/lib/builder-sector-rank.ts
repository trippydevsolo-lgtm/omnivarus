// Builder profile: where this builder ranks among everyone with tracked repos in their main sector,
// by total stars and by measured stars gained over 7 days (worked out from each repo's 7-day % change, as
// elsewhere on the site). The main sector is the one holding most of
// their repos (ties go to more stars); Uncatalogued never counts. Pure.

export type RankRepoIn = {
  owner: string;
  sector: string;
  stars: number;
  /** 7-day star change in percent, as stored on the repo; not a star count. */
  v7d: number | null;
  v7d_measured: boolean | null;
};

export type SectorRank = {
  sector: string;
  /** This builder's repos in the sector. */
  repos: number;
  builders: number;
  stars: { rank: number; value: number };
  /** Null when none of this builder's repos in the sector has a measured 7-day reading. */
  gain: { rank: number; of: number; value: number } | null;
};

import { starsGained } from "@/lib/signals";

const UNSORTED = "Uncatalogued";

export function mainSector(mine: RankRepoIn[]): string | null {
  const by = new Map<string, { n: number; stars: number }>();
  for (const r of mine) {
    if (!r.sector || r.sector === UNSORTED) continue;
    const s = by.get(r.sector) ?? { n: 0, stars: 0 };
    s.n += 1;
    s.stars += r.stars;
    by.set(r.sector, s);
  }
  let best: [string, { n: number; stars: number }] | null = null;
  for (const e of by) {
    if (!best || e[1].n > best[1].n || (e[1].n === best[1].n && e[1].stars > best[1].stars))
      best = e;
  }
  return best?.[0] ?? null;
}

/** Competition rank (1, 2, 2, 4) of `value` among `values`, highest first. */
function rankOf(value: number, values: number[]) {
  return 1 + values.filter((v) => v > value).length;
}

export function builderSectorRank(
  owner: string,
  sector: string,
  sectorRepos: RankRepoIn[],
): SectorRank | null {
  const me = owner.toLowerCase();
  const stars = new Map<string, number>();
  const gain = new Map<string, number>();
  let repos = 0;
  for (const r of sectorRepos) {
    if (r.sector !== sector) continue;
    const o = r.owner.toLowerCase();
    stars.set(o, (stars.get(o) ?? 0) + r.stars);
    if (r.v7d_measured && r.v7d !== null && Number.isFinite(r.v7d)) {
      gain.set(o, (gain.get(o) ?? 0) + starsGained(r.stars, Number(r.v7d)));
    }
    if (o === me) repos += 1;
  }
  const myStars = stars.get(me);
  if (myStars === undefined) return null;
  const myGain = gain.get(me);
  return {
    sector,
    repos,
    builders: stars.size,
    stars: { rank: rankOf(myStars, [...stars.values()]), value: myStars },
    gain:
      myGain === undefined
        ? null
        : { rank: rankOf(myGain, [...gain.values()]), of: gain.size, value: myGain },
  };
}
