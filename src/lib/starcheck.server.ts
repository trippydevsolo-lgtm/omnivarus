import { summarizeStars, STAR_SAMPLE, type StarCheck, type Stargazer } from "./starcheck";

// Read live from GitHub when a dossier opens; kept in memory for six hours, never stored.
// Cost: up to three pages of the repo's public activity feed plus one GraphQL query.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;
const LOGIN = /^[A-Za-z0-9-]{1,39}$/;
const cache = new Map<string, { at: number; value: StarReading }>();

export type StarReading = { status: "ok"; result: StarCheck } | { status: "error" };

type GhEvent = { type: string; created_at: string; actor?: { login: string } | null };
type GqlUser = {
  createdAt: string;
  followers: { totalCount: number };
  following: { totalCount: number };
  repositories: { totalCount: number };
} | null;

/**
 * GitHub's stargazer list now needs a signed-in user and is not open to apps, so the latest stars
 * come from the repo's public activity feed (WatchEvent), the same source as notable stargazers.
 */
export async function readStarCheck(owner: string, name: string): Promise<StarReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return { status: "error" };
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const { gh } = await import("./radar.server");
  const starredAt = new Map<string, string>();
  for (let page = 1; page <= 3 && starredAt.size < STAR_SAMPLE; page++) {
    const events = await gh<GhEvent[]>(`/repos/${owner}/${name}/events?per_page=100&page=${page}`);
    if (!events) {
      if (page === 1) return { status: "error" };
      break;
    }
    for (const e of events) {
      const login = e.actor?.login;
      if (e.type === "WatchEvent" && login && LOGIN.test(login) && !starredAt.has(login)) {
        starredAt.set(login, e.created_at);
      }
    }
    if (events.length < 100) break;
  }
  const logins = [...starredAt.keys()].slice(0, STAR_SAMPLE);
  let users: Record<string, GqlUser> = {};
  if (logins.length > 0) {
    const query = `{ ${logins
      .map(
        (l, i) =>
          `u${i}: user(login: ${JSON.stringify(l)}) { createdAt followers { totalCount } following { totalCount } repositories(privacy: PUBLIC) { totalCount } }`,
      )
      .join(" ")} }`;
    const res = await gh<{ data: Record<string, GqlUser> | null }>("/graphql", { query });
    if (!res?.data) return { status: "error" };
    users = res.data;
  }
  const list: Stargazer[] = logins.map((l, i) => {
    const u = users[`u${i}`];
    return {
      starredAt: starredAt.get(l)!,
      user: u
        ? {
            createdAt: u.createdAt,
            followers: u.followers.totalCount,
            following: u.following.totalCount,
            publicRepos: u.repositories.totalCount,
          }
        : null,
    };
  });
  const value: StarReading = { status: "ok", result: summarizeStars(list) };
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  return value;
}
