/**
 * Evidence panels read GitHub and other outside services live. They may only do so for a repo
 * Omnivarus already tracks: the visitor names the repo, but the lookup uses the stored name.
 * Pure, so the rule is testable; the database lookup lives in `tracked.server.ts`.
 */
export type RepoName = { owner: string; name: string };
export type FindTracked = (owner: string, name: string) => Promise<RepoName | null>;

const NAME_RE = /^[A-Za-z0-9_.-]{1,100}$/;

export class NotTrackedError extends Error {
  constructor() {
    super("Repo not tracked");
    this.name = "NotTrackedError";
  }
}

export function createTrackedGuard(
  find: FindTracked,
  opts: { ttlMs?: number; max?: number; now?: () => number } = {},
) {
  const ttl = opts.ttlMs ?? 600_000;
  const max = opts.max ?? 2000;
  const now = opts.now ?? Date.now;
  const seen = new Map<string, { at: number; repo: RepoName }>();

  /** Runs `read` with the stored name of a tracked repo; refuses before any outside lookup otherwise. */
  return async function forTracked<T>(
    owner: string,
    name: string,
    read: (owner: string, name: string) => Promise<T>,
  ): Promise<T> {
    if (!NAME_RE.test(owner) || !NAME_RE.test(name)) throw new NotTrackedError();
    const key = `${owner}/${name}`.toLowerCase();
    const hit = seen.get(key);
    let repo = hit && now() - hit.at < ttl ? hit.repo : null;
    if (!repo) {
      repo = await find(owner, name);
      // Only "tracked" answers are remembered, so a repo added a moment ago works at once.
      if (!repo) throw new NotTrackedError();
      if (seen.size >= max) seen.clear();
      seen.set(key, { at: now(), repo });
    }
    return read(repo.owner, repo.name);
  };
}
