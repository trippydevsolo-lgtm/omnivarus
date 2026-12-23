import { createMemoCache } from "./memo-cache";
import { gh } from "./radar.server";

// One repo's default branch and file list, shared by the dossier panels that read files live
// (build integrity, secrets hygiene, container and infrastructure). Two GitHub API calls per repo,
// kept in memory for 30 minutes so opening several panels doesn't repeat them. Never stored.
export type RepoTree = {
  full: string;
  branch: string;
  /** Blob paths; null when GitHub didn't return the tree. */
  paths: string[] | null;
  truncated: boolean;
};

type Repo = { default_branch: string; full_name: string };
type Tree = { tree: { path: string; type: string }[]; truncated?: boolean };

const cache = createMemoCache({ ttlMs: 30 * 60 * 1000, max: 100 });

const MAX_BYTES = 200_000;

export async function repoTree(owner: string, name: string): Promise<RepoTree | null> {
  const key = `${owner}/${name}`.toLowerCase();
  const value = await cache
    .get(key, async () => {
      const repo = await gh<Repo>(`/repos/${owner}/${name}`);
      if (!repo) throw new Error("repo not readable");
      const tree = await gh<Tree>(
        `/repos/${repo.full_name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`,
      );
      return {
        full: repo.full_name,
        branch: repo.default_branch,
        paths: tree ? tree.tree.filter((t) => t.type === "blob").map((t) => t.path) : null,
        truncated: Boolean(tree?.truncated),
      } satisfies RepoTree;
    })
    .catch(() => null);
  // A missing tree is usually a rate limit or a hiccup: don't keep it, so the next open tries again.
  if (value && value.paths === null) cache.forget(key);
  return value;
}

/** A file's text from raw.githubusercontent.com (no API quota), cut at 200 KB; null on any failure. */
export async function rawFile(full: string, ref: string, path: string): Promise<string | null> {
  const url = `https://raw.githubusercontent.com/${full}/${encodeURIComponent(ref)}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "omnivarus-radar" } });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text;
  } catch {
    return null;
  }
}
