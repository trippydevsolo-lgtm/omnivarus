import { modelCandidates, modelSafety, type ModelSafety } from "./modelsec";
import { rawFile, repoTree } from "./repo-tree.server";

// Read live when a dossier opens; kept in memory for six hours, never stored in the database.
// Uses the shared file list (no extra GitHub API calls when another panel already read it), then
// opens at most 30 Python files from raw.githubusercontent.com, which has no API quota. Repos with no
// Python files open nothing.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type ModelReading = ({ status: "ok" } & ModelSafety) | { status: "error" };

const cache = new Map<string, { at: number; value: Promise<ModelReading> }>();

async function read(owner: string, name: string): Promise<ModelReading> {
  const tree = await repoTree(owner, name);
  if (!tree) return { status: "error" };
  if (!tree.paths)
    return {
      status: "ok",
      ...modelSafety({ paths: null, truncated: false, candidates: null, sources: [] }),
    };
  const c = modelCandidates(tree.paths);
  const texts = await Promise.all(c.source.map((p) => rawFile(tree.full, tree.branch, p)));
  const sources = texts.filter((t): t is string => t !== null);
  return {
    status: "ok",
    ...modelSafety({ paths: tree.paths, truncated: tree.truncated, candidates: c, sources }),
  };
}

/** Model and data file evidence for one repo. Six-hour memory cache; failures are not kept. */
export function readModelSafety(owner: string, name: string): Promise<ModelReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve({ status: "error" });
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = read(owner, name).catch((): ModelReading => ({ status: "error" }));
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  void value.then((v) => {
    if ((v.status === "error" || !v.checked) && cache.get(k)?.value === value) cache.delete(k);
  });
  return value;
}
