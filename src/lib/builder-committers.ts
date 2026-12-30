// Builder profile: who commits to this builder's own tracked repos, from the commit samples
// Omnivarus read (up to 100 commits from the last 90 days per repo). Bots and AI co-author tags are
// counted apart, as on the builder graph. Pure.
import { isToolAccount } from "@/lib/builders";

export type CommitterRowIn = { repo_id: number; login: string; commits: number };

export type Committer = { login: string; commits: number; repos: number; isOwner: boolean };

export type BuilderCommitters = {
  /** People (not bots or AI tags) seen committing, the owner included. */
  people: number;
  /** Repos with at least one sampled commit by a person. */
  repos: number;
  commits: number;
  /** Owner's share of the people's sampled commits; null when the owner never shows up (as for organizations). */
  ownerShare: number | null;
  /** Bot and AI co-author accounts left out of the counts above. */
  tools: number;
  top: Committer[];
};

export const COMMITTERS_TOP = 8;

export function builderCommitters(rows: CommitterRowIn[], owner: string): BuilderCommitters | null {
  const me = owner.toLowerCase();
  const people = new Map<string, Committer & { repoIds: Set<number> }>();
  const tools = new Set<string>();
  const repoIds = new Set<number>();
  for (const r of rows) {
    if (!r.login || !Number.isFinite(r.commits) || r.commits <= 0) continue;
    const key = r.login.toLowerCase();
    if (isToolAccount(key)) {
      tools.add(key);
      continue;
    }
    const p = people.get(key) ?? {
      login: r.login,
      commits: 0,
      repos: 0,
      isOwner: key === me,
      repoIds: new Set<number>(),
    };
    p.commits += r.commits;
    p.repoIds.add(r.repo_id);
    p.repos = p.repoIds.size;
    people.set(key, p);
    repoIds.add(r.repo_id);
  }
  if (people.size === 0) return null;
  const all = [...people.values()];
  const commits = all.reduce((s, p) => s + p.commits, 0);
  const ownerRow = people.get(me);
  return {
    people: all.length,
    repos: repoIds.size,
    commits,
    ownerShare: ownerRow && commits > 0 ? ownerRow.commits / commits : null,
    tools: tools.size,
    top: all
      .sort((a, b) => b.commits - a.commits || a.login.localeCompare(b.login))
      .slice(0, COMMITTERS_TOP)
      .map(({ login, commits: c, repos, isOwner }) => ({ login, commits: c, repos, isOwner })),
  };
}
