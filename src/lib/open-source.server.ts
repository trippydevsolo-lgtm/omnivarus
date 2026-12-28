// The landing's Build with us numbers, read by our server instead of each visitor's browser.
// Browsers asked GitHub with no login, and GitHub allows 60 such asks an hour per internet address,
// so visitors on shared mobile addresses saw "couldn't load". The server asks with the owner's
// GitHub connection and keeps the answer, so every visitor shares one read.
import {
  cleanContributors,
  cleanRepoStats,
  REPO_NAME,
  REPO_OWNER,
  type Contributor,
  type RepoStats,
} from "./open-source";

export type OpenSourceData = {
  stats: RepoStats | null;
  /** "github": read live from GitHub; "reading": our own last hourly reading of the repo. */
  statsFrom: "github" | "reading" | null;
  contributors: Contributor[];
};

type Deps = {
  github: (path: string) => Promise<unknown>;
  /** Our own last hourly reading of the repo, used when GitHub doesn't answer. */
  lastReading: () => Promise<unknown>;
};

/** Pure apart from its two reads, so it is tested. Never throws. */
export async function loadOpenSource(deps: Deps): Promise<OpenSourceData> {
  const base = `/repos/${REPO_OWNER}/${REPO_NAME}`;
  const [repo, people] = await Promise.all([
    deps.github(base).catch(() => null),
    deps.github(`${base}/contributors?per_page=50`).catch(() => null),
  ]);
  let stats = cleanRepoStats(repo);
  let statsFrom: OpenSourceData["statsFrom"] = stats ? "github" : null;
  if (!stats) {
    const row = (await deps.lastReading().catch(() => null)) as {
      stars?: unknown;
      forks?: unknown;
      open_issues?: unknown;
    } | null;
    stats = row
      ? cleanRepoStats({
          stargazers_count: row.stars,
          forks_count: row.forks,
          open_issues_count: row.open_issues,
        })
      : null;
    statsFrom = stats ? "reading" : null;
  }
  return { stats, statsFrom, contributors: cleanContributors(people) };
}
