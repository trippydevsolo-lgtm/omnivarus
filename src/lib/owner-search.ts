/** Owner matches for a search box: which builders' logins contain what was typed. Pure. */
export type OwnerRepoIn = { owner: string; stars: number };
export type OwnerMatch = { login: string; repos: number; stars: number };

/** Shortest text that searches owners: one or two letters match too many logins to help. */
export const OWNER_QUERY_MIN = 2;
/** GitHub logins are at most 39 characters. */
export const OWNER_LOGIN_MAX = 39;
/** Most owners one search box lists. */
export const OWNER_MATCHES_MAX = 5;

/** What a search box sends as the owner part: `owner/` or `owner/name` searches that owner. */
export function ownerQuery(text: string): string {
  const q = text.trim().replace(/^@/, "");
  const head = q.includes("/") ? (q.split("/")[0] ?? "") : q;
  return /^[A-Za-z0-9-]+$/.test(head) &&
    head.length >= OWNER_QUERY_MIN &&
    head.length <= OWNER_LOGIN_MAX
    ? head
    : "";
}

/** Why typed text can't be searched as a login, for a box that explains itself; null when it can. */
export function loginProblem(text: string): "short" | "chars" | "long" | null {
  const q = text.trim().replace(/^@/, "");
  const head = q.includes("/") ? (q.split("/")[0] ?? "") : q;
  if (head && !/^[A-Za-z0-9-]+$/.test(head)) return "chars";
  if (head.length > OWNER_LOGIN_MAX) return "long";
  if (head.length < OWNER_QUERY_MIN) return "short";
  return null;
}

/**
 * Groups repo rows by owner, keeps owners whose login contains `q`, and orders them: an exact login
 * first, then logins that start with `q`, then by tracked repo count and stars.
 */
export function ownerMatches(
  q: string,
  rows: OwnerRepoIn[],
  max = OWNER_MATCHES_MAX,
): OwnerMatch[] {
  const needle = q.toLowerCase();
  if (!needle) return [];
  const by = new Map<string, OwnerMatch>();
  for (const r of rows) {
    if (!r.owner.toLowerCase().includes(needle)) continue;
    const key = r.owner.toLowerCase();
    const m = by.get(key) ?? { login: r.owner, repos: 0, stars: 0 };
    m.repos += 1;
    m.stars += Math.max(0, r.stars);
    by.set(key, m);
  }
  const rank = (login: string) => {
    const l = login.toLowerCase();
    return l === needle ? 0 : l.startsWith(needle) ? 1 : 2;
  };
  return [...by.values()]
    .sort(
      (a, b) =>
        rank(a.login) - rank(b.login) ||
        b.repos - a.repos ||
        b.stars - a.stars ||
        a.login.localeCompare(b.login),
    )
    .slice(0, max);
}
