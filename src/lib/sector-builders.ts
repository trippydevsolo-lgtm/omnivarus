// Who builds a sector, and which sectors are next door? Pure rules over catalogue rows already stored.
// Builders are repo owners (a person or an organisation). Neighbours come from shared topics, weighted
// so that topics found in many sectors count for less; nothing is guessed for repos without topics.

export type BuilderRow = {
  sector: string | null;
  owner: string;
  stars: number;
  topics: string[] | null;
};

/** Fewer repos than this and the page shows the builders but no verdict. */
export const BUILDERS_MIN_REPOS = 10;
/** Top five builders with 2+ repos holding under this share of the repos reads "spread out". */
export const SPREAD_SHARE = 0.25;
/** At or above this share reads "a few builders lead". */
export const LED_SHARE = 0.4;
/** A topic counts for a sector only when at least this many of its repos carry it. */
export const TOPIC_MIN_REPOS = 2;
/** Neighbours below this similarity (0 to 1) are not shown. */
export const NEIGHBOUR_MIN = 0.05;
/** At or above this similarity a neighbour reads "close". */
export const NEIGHBOUR_CLOSE = 0.25;

export type BuilderVerdict = "spread" | "some" | "led" | "insufficient";

export type TopBuilder = { owner: string; repos: number; stars: number };

export type Neighbour = {
  sector: string;
  /** Cosine similarity of weighted topic counts, 0 to 1. */
  score: number;
  close: boolean;
  /** Up to three topics that tie the two sectors together most. */
  topics: string[];
  /** Builders with repos in both sectors. */
  sharedBuilders: number;
};

export type SectorBuilders = {
  repos: number;
  builders: number;
  /** Builders with exactly one repo in this sector. */
  oneRepo: number;
  /**
   * Share of the sector's repos from its five biggest builders with two or more repos here, 0 to 1,
   * or null with no repos. Builders with one repo each never count, so a sector of all one-repo
   * builders reads 0 however small it is.
   */
  top5Share: number | null;
  /** Share of the sector's stars held by its single biggest builder by stars, 0 to 1, or null. */
  topStarShare: number | null;
  topStarOwner: string | null;
  verdict: BuilderVerdict;
  /** Builders with two or more repos here, biggest first, at most five. */
  top: TopBuilder[];
  /** Builders here who also have repos in another live sector. */
  alsoElsewhere: number;
  neighbours: Neighbour[];
};

const key = (o: string) => o.toLowerCase();

function topicWeights(rows: BuilderRow[], sectors: readonly string[]) {
  const counts = new Map<string, Map<string, number>>();
  for (const s of sectors) counts.set(s, new Map());
  for (const r of rows) {
    const m = r.sector ? counts.get(r.sector) : undefined;
    if (!m) continue;
    for (const t of new Set(r.topics ?? [])) m.set(t, (m.get(t) ?? 0) + 1);
  }
  for (const m of counts.values()) {
    for (const [t, c] of m) if (c < TOPIC_MIN_REPOS) m.delete(t);
  }
  const df = new Map<string, number>();
  for (const m of counts.values()) for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const n = sectors.length;
  const out = new Map<string, Map<string, number>>();
  for (const [s, m] of counts) {
    const w = new Map<string, number>();
    for (const [t, c] of m) {
      const idf = Math.log(n / (df.get(t) ?? 1));
      if (idf > 0) w.set(t, c * idf);
    }
    out.set(s, w);
  }
  return out;
}

function norm(w: Map<string, number>) {
  let s = 0;
  for (const v of w.values()) s += v * v;
  return Math.sqrt(s);
}

/**
 * Builders and neighbours for one sector. `rows` is the whole live catalogue (unflagged, non-adult);
 * `sectors` the live sectors to compare against, Uncatalogued left out by the caller.
 */
export function sectorBuilders(
  name: string,
  rows: BuilderRow[],
  sectors: readonly string[],
): SectorBuilders {
  const mine = rows.filter((r) => r.sector === name);
  const by = new Map<string, TopBuilder>();
  for (const r of mine) {
    const k = key(r.owner);
    const b = by.get(k) ?? { owner: r.owner, repos: 0, stars: 0 };
    b.repos += 1;
    b.stars += Math.max(0, r.stars ?? 0);
    by.set(k, b);
  }
  const list = [...by.values()];
  const byRepos = [...list].sort(
    (a, b) => b.repos - a.repos || b.stars - a.stars || a.owner.localeCompare(b.owner),
  );
  const byStars = [...list].sort((a, b) => b.stars - a.stars || a.owner.localeCompare(b.owner));
  const repos = mine.length;
  const stars = list.reduce((s, b) => s + b.stars, 0);
  const multi = byRepos.filter((b) => b.repos >= 2);
  const top5 = multi.slice(0, 5).reduce((s, b) => s + b.repos, 0);
  const top5Share = repos > 0 ? top5 / repos : null;
  const verdict: BuilderVerdict =
    repos < BUILDERS_MIN_REPOS || top5Share === null
      ? "insufficient"
      : top5Share >= LED_SHARE
        ? "led"
        : top5Share < SPREAD_SHARE
          ? "spread"
          : "some";

  const live = new Set(sectors);
  const ownersBySector = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!r.sector || !live.has(r.sector)) continue;
    const set = ownersBySector.get(r.sector) ?? new Set<string>();
    set.add(key(r.owner));
    ownersBySector.set(r.sector, set);
  }
  const here = new Set(by.keys());
  let alsoElsewhere = 0;
  for (const o of here) {
    for (const [s, set] of ownersBySector) {
      if (s !== name && set.has(o)) {
        alsoElsewhere += 1;
        break;
      }
    }
  }

  const neighbours: Neighbour[] = [];
  const weights = topicWeights(rows, sectors);
  const a = weights.get(name);
  if (a && a.size > 0) {
    const na = norm(a);
    for (const [s, b] of weights) {
      if (s === name || b.size === 0) continue;
      let dot = 0;
      const shared: [string, number][] = [];
      for (const [t, v] of a) {
        const u = b.get(t);
        if (u) {
          dot += v * u;
          shared.push([t, v * u]);
        }
      }
      if (dot === 0) continue;
      const score = dot / (na * norm(b));
      if (score < NEIGHBOUR_MIN) continue;
      shared.sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
      let sharedBuilders = 0;
      const other = ownersBySector.get(s);
      if (other) for (const o of here) if (other.has(o)) sharedBuilders += 1;
      neighbours.push({
        sector: s,
        score,
        close: score >= NEIGHBOUR_CLOSE,
        topics: shared.slice(0, 3).map(([t]) => t),
        sharedBuilders,
      });
    }
    neighbours.sort((x, y) => y.score - x.score || x.sector.localeCompare(y.sector));
  }

  return {
    repos,
    builders: list.length,
    oneRepo: list.filter((b) => b.repos === 1).length,
    top5Share,
    topStarShare: stars > 0 && byStars[0] ? byStars[0].stars / stars : null,
    topStarOwner: stars > 0 && byStars[0] ? byStars[0].owner : null,
    verdict,
    top: multi.slice(0, 5),
    alsoElsewhere,
    neighbours: neighbours.slice(0, 3),
  };
}
