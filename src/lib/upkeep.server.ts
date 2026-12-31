import { createMemoCache } from "./memo-cache";
import { gh } from "./radar.server";
import { repoTree } from "./repo-tree.server";
import {
  contribPaths,
  issueFacts,
  pullFacts,
  releaseFacts,
  type ContribPath,
  type GhIssue,
  type GhPull,
  type GhRelease,
  type IssueFacts,
  type PullFacts,
  type ReleaseFacts,
} from "./upkeep";

// Read live when a dossier tab opens; kept in memory for six hours, never stored in the database.
// Releases: one GitHub API call (Overview). Upkeep: three calls (closed pull requests, closed
// issues, a count of open pull requests) plus the shared file list (People & risk).
// Never changes any Omnivarus score, label, flag or Call.
const SIX_HOURS = 6 * 60 * 60 * 1000;
const releases = createMemoCache({ ttlMs: SIX_HOURS, max: 500 });
const upkeep = createMemoCache({ ttlMs: SIX_HOURS, max: 300 });
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type ReleaseReading = ({ status: "ok" } & ReleaseFacts) | { status: "error" };
export type UpkeepReading =
  | {
      status: "ok";
      pulls: PullFacts | null;
      issues: IssueFacts | null;
      openPulls: number | null;
      contrib: ContribPath[] | null;
    }
  | { status: "error" };

async function cached<T extends { status: string }>(
  cache: ReturnType<typeof createMemoCache>,
  owner: string,
  name: string,
  load: () => Promise<T>,
): Promise<T | { status: "error" }> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return { status: "error" };
  const key = `${owner}/${name}`.toLowerCase();
  const value = await cache.get(key, load).catch(() => ({ status: "error" as const }));
  if (value.status === "error") cache.forget(key);
  return value;
}

/** The latest 20 GitHub releases of one repo, read as facts for the Overview. */
export function readReleases(owner: string, name: string): Promise<ReleaseReading> {
  return cached(releases, owner, name, async (): Promise<ReleaseReading> => {
    const list = await gh<GhRelease[]>(`/repos/${owner}/${name}/releases?per_page=20`);
    if (!list) return { status: "error" };
    return { status: "ok", ...releaseFacts(list, Date.now()) };
  });
}

/** How pull requests and issues get handled, and the paths to contribute, for People & risk. */
export function readUpkeep(owner: string, name: string): Promise<UpkeepReading> {
  return cached(upkeep, owner, name, async (): Promise<UpkeepReading> => {
    const full = `${owner}/${name}`;
    const [pulls, issues, open, tree] = await Promise.all([
      gh<GhPull[]>(`/repos/${full}/pulls?state=closed&sort=updated&direction=desc&per_page=30`),
      gh<GhIssue[]>(`/repos/${full}/issues?state=closed&sort=updated&direction=desc&per_page=100`),
      gh<{ total_count: number }>(
        `/search/issues?q=${encodeURIComponent(`repo:${full} is:pr is:open`)}&per_page=1`,
      ),
      repoTree(owner, name),
    ]);
    if (!pulls && !issues && !tree?.paths) return { status: "error" };
    return {
      status: "ok",
      pulls: pulls ? pullFacts(pulls) : null,
      issues: issues ? issueFacts(issues) : null,
      openPulls: open ? open.total_count : null,
      contrib: tree?.paths ? contribPaths(tree.paths) : null,
    };
  });
}
