import { publicDb } from "./radar.server";
import { createTrackedGuard } from "./tracked";

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** The stored name of a tracked repo, also found by an earlier name on file. Database only, never GitHub. */
async function findTracked(owner: string, name: string) {
  const db = publicDb();
  const asked = `${owner}/${name}`;
  const { data: repo } = await db
    .from("repos")
    .select("owner, name")
    .ilike("full_name", escapeLike(asked))
    .maybeSingle();
  if (repo) return repo;
  const { data: alias } = await db
    .from("repo_aliases")
    .select("repo_id")
    .eq("old_name", asked.toLowerCase())
    .maybeSingle();
  if (!alias) return null;
  const { data: moved } = await db
    .from("repos")
    .select("owner, name")
    .eq("id", alias.repo_id)
    .maybeSingle();
  return moved ?? null;
}

/** Wraps a live evidence reader so it only ever runs for a repo Omnivarus tracks. */
export const forTracked = createTrackedGuard(findTracked);
