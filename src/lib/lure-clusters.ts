// Look-alike group spotter for the admin page. It reads repos already stored and groups the ones that look like one
// operation run across many accounts: made the same week, near-identical star counts, brand-new owner accounts,
// a handful of filler commits, the same README title template. It never flags, hides or scores anything:
// an admin reads each group and decides. A group is a reason to look closer, not proof.

export type ClusterRepo = {
  id: number;
  fullName: string;
  owner: string;
  stars: number;
  momentum: number | null;
  createdAt: string;
  flagged: boolean;
  homepage: string | null;
  description: string | null;
  /** First lines of the README as stored with the repo's details. */
  readme: string | null;
  /** When the owner's GitHub account was made, when we have read it. */
  ownerSince: string | null;
  /** Commits sampled from the repo's history (capped at 100), when read. */
  commits: number | null;
};

export type SignalId =
  "star-twins" | "fresh-accounts" | "thin-history" | "own-pages" | "same-template" | "year-names";

export const SIGNAL_LABELS: Record<SignalId, string> = {
  "star-twins": "Made within 2 days with near-identical stars",
  "fresh-accounts": "Owner accounts made under 30 days before the repo",
  "thin-history": "A handful of commits each",
  "own-pages": "Homepage on the owner's own github.io page",
  "same-template": "Same README title or description template",
  "year-names": "Owner names that end in a year",
};

export type Cluster = {
  members: ClusterRepo[];
  /** How many member pairs showed each signal. */
  signals: Partial<Record<SignalId, number>>;
  flagged: number;
  /** Members still listed on the site: what an admin would act on. */
  listed: ClusterRepo[];
};

const DAY = 86_400_000;
/** Pairs further apart than this in creation time are never compared. */
const WINDOW_DAYS = 7;
/** A pair needs this many signals to link. Two alone (say, star twins made the same week) are common for real repos. */
export const MIN_SIGNALS = 3;
/** Groups smaller than this are left out unless one member is already hidden. */
export const MIN_GROUP = 3;
const FRESH_DAYS = 30;
const THIN_COMMITS = 15;
const YEAR_NAME = /^[a-z]+(19[5-9]\d|20[0-2]\d)$/i;

const time = (iso: string | null) => (iso ? Date.parse(iso) : Number.NaN);

/** True when stars sit within 2% (or 3 stars) of each other. */
export const starTwins = (a: number, b: number) =>
  Math.min(a, b) >= 50 && Math.abs(a - b) <= Math.max(3, Math.max(a, b) * 0.02);

const ownPages = (r: ClusterRepo) => {
  if (!r.homepage) return false;
  try {
    return new URL(r.homepage).hostname.toLowerCase() === `${r.owner.toLowerCase()}.github.io`;
  } catch {
    return false;
  }
};

const fresh = (r: ClusterRepo) => {
  const made = time(r.createdAt);
  const since = time(r.ownerSince);
  return Number.isFinite(made) && Number.isFinite(since) && made - since < FRESH_DAYS * DAY;
};

/**
 * The shape of a README title or description with the product name taken out: "New Relic - APM agent on Windows 10/11"
 * and "Grafana - Monitoring on Windows 10/11" both end in "on windows 10/11". Returns the last four words of the first line,
 * or null when the line is too short to say anything.
 */
export function templateTail(text: string | null): string | null {
  if (!text) return null;
  const first = text
    .replace(/<[^>]*>|&nbsp;|[\u200b\u00a0]/g, " ")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[#>*\s]+/, "").trim())
    .find((l) => l.length > 0);
  if (!first) return null;
  const words = first
    .toLowerCase()
    .replace(/[^\p{L}\p{N}/+.]+/gu, " ")
    .trim()
    .split(/\s+/);
  if (words.length < 6) return null;
  return words.slice(-4).join(" ");
}

type Traits = {
  owner: string;
  made: number;
  stars: number;
  fresh: boolean;
  thin: boolean;
  pages: boolean;
  tail: string | null;
  yearName: boolean;
};

const traits = (r: ClusterRepo): Traits => ({
  owner: r.owner.toLowerCase(),
  made: time(r.createdAt),
  stars: r.stars,
  fresh: fresh(r),
  thin: r.commits != null && r.commits <= THIN_COMMITS,
  pages: ownPages(r),
  tail: templateTail(r.readme) ?? templateTail(r.description),
  yearName: YEAR_NAME.test(r.owner),
});

function sharedSignals(a: Traits, b: Traits): SignalId[] {
  if (a.owner === b.owner) return [];
  const gap = Math.abs(a.made - b.made);
  if (!(gap < WINDOW_DAYS * DAY)) return [];
  const out: SignalId[] = [];
  if (gap < 2 * DAY && starTwins(a.stars, b.stars)) out.push("star-twins");
  if (a.fresh && b.fresh) out.push("fresh-accounts");
  if (a.thin && b.thin) out.push("thin-history");
  if (a.pages && b.pages) out.push("own-pages");
  if (a.tail && a.tail === b.tail) out.push("same-template");
  if (a.yearName && b.yearName) out.push("year-names");
  return out;
}

/** Signals two repos from different owners share. Empty when they are by one owner or made far apart. */
export const pairSignals = (a: ClusterRepo, b: ClusterRepo): SignalId[] =>
  sharedSignals(traits(a), traits(b));

/** Groups repos linked by pairs that share at least MIN_SIGNALS signals. Biggest groups with listed members first. */
export function findClusters(repos: ClusterRepo[]): Cluster[] {
  const items = repos
    .map((r) => ({ r, t: traits(r) }))
    .filter((x) => Number.isFinite(x.t.made))
    .sort((x, y) => x.t.made - y.t.made);
  const parent = items.map((_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while (parent[root] !== root) root = parent[root] ?? root;
    return root;
  };
  const edges: { i: number; j: number; s: SignalId[] }[] = [];
  items.forEach((a, i) => {
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (!b || b.t.made - a.t.made >= WINDOW_DAYS * DAY) break;
      const s = sharedSignals(a.t, b.t);
      if (s.length >= MIN_SIGNALS) {
        edges.push({ i, j, s });
        parent[find(i)] = find(j);
      }
    }
  });
  const groups = new Map<
    number,
    { idx: Set<number>; signals: Partial<Record<SignalId, number>> }
  >();
  for (const e of edges) {
    const root = find(e.i);
    const g = groups.get(root) ?? { idx: new Set<number>(), signals: {} };
    g.idx.add(e.i).add(e.j);
    for (const s of e.s) g.signals[s] = (g.signals[s] ?? 0) + 1;
    groups.set(root, g);
  }
  const out: Cluster[] = [];
  for (const g of groups.values()) {
    const members = [...g.idx]
      .flatMap((i) => (items[i] ? [items[i].r] : []))
      .sort((x, y) => (y.momentum ?? 0) - (x.momentum ?? 0));
    const flagged = members.filter((m) => m.flagged).length;
    if (members.length < MIN_GROUP && flagged === 0) continue;
    out.push({ members, signals: g.signals, flagged, listed: members.filter((m) => !m.flagged) });
  }
  return out.sort(
    (x, y) => y.listed.length - x.listed.length || y.members.length - x.members.length,
  );
}
