// The landing's "Build with us" chapter: the repo, its contributors and ways to help. Pure, so it is tested.
import { msg } from "@/i18n/messages";

export const REPO_OWNER = "trippydevsolo-lgtm";
export const REPO_NAME = "omnivarus";
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;

type GhContributor = {
  login?: unknown;
  type?: unknown;
  avatar_url?: unknown;
  contributions?: unknown;
} | null;

export type Contributor = { login: string; avatar: string; url: string; commits: number };

/** GitHub's contributor list, minus bots, most commits first, at most `max`. Bad rows are dropped. */
export function cleanContributors(raw: unknown, max = 24): Contributor[] {
  if (!Array.isArray(raw)) return [];
  const out: Contributor[] = [];
  for (const r of raw as GhContributor[]) {
    const login = typeof r?.login === "string" ? r.login : "";
    if (!/^[a-z\d](?:[a-z\d-]{0,38})(?:\[bot\])?$/i.test(login)) continue;
    if (r?.type === "Bot" || login.endsWith("[bot]")) continue;
    const avatar = typeof r?.avatar_url === "string" ? (r?.avatar_url as string) : "";
    if (!avatar.startsWith("https://avatars.githubusercontent.com/")) continue;
    out.push({
      login,
      avatar,
      url: `https://github.com/${login}`,
      commits: typeof r?.contributions === "number" ? r.contributions : 0,
    });
  }
  return out.sort((a, b) => b.commits - a.commits).slice(0, max);
}

export type RepoStats = { stars: number; forks: number; issues: number };

export function cleanRepoStats(raw: unknown): RepoStats | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as {
    stargazers_count?: unknown;
    forks_count?: unknown;
    open_issues_count?: unknown;
  };
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const stars = n(r.stargazers_count);
  const forks = n(r.forks_count);
  const issues = n(r.open_issues_count);
  if (stars === null || forks === null || issues === null) return null;
  return { stars, forks, issues };
}

/** Ways to help, each with where it starts. Every link is public and needs no account but GitHub's. */
export const HELP_WAYS = [
  {
    title: msg("Pick up a good first issue"),
    text: msg("Small, well-scoped tasks with the context written down."),
    href: `${REPO_URL}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`,
  },
  {
    title: "Report a bug",
    text: msg("Something wrong, slow or confusing? The bug form asks for what we need."),
    href: `${REPO_URL}/issues/new?template=bug.yml`,
  },
  {
    title: "Suggest a feature",
    text: msg("Post it on the Roadmap, where everyone can upvote it."),
    href: "/roadmap",
  },
  {
    title: msg("Improve the docs"),
    text: msg("Unclear wording on the Method page or FAQ is a bug too."),
    href: `${REPO_URL}/blob/main/src/routes/docs.tsx`,
  },
  {
    title: msg("Report a security problem"),
    text: msg("Privately, never in a public issue. See SECURITY.md."),
    href: `${REPO_URL}/blob/main/SECURITY.md`,
  },
  {
    title: msg("Read the contributor guide"),
    text: msg("Setup, checks, house rules and the CLA, on one page."),
    href: `${REPO_URL}/blob/main/CONTRIBUTING.md`,
  },
] as const;
