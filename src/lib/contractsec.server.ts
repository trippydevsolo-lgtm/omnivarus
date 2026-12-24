import { contractCandidates, contractSafety, type ContractSafety } from "./contractsec";
import { rawFile, repoTree } from "./repo-tree.server";

// Read live when a dossier opens; kept in memory for six hours, never stored in the database.
// Uses the shared file list (no extra GitHub API calls when another panel already read it), then
// opens at most 15 CI workflow files from raw.githubusercontent.com, which has no API quota. Repos with no
// contract sources or contract framework files open nothing.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type ContractReading = ({ status: "ok" } & ContractSafety) | { status: "error" };

const cache = new Map<string, { at: number; value: Promise<ContractReading> }>();

async function read(owner: string, name: string): Promise<ContractReading> {
  const tree = await repoTree(owner, name);
  if (!tree) return { status: "error" };
  if (!tree.paths)
    return {
      status: "ok",
      ...contractSafety({ paths: null, truncated: false, candidates: null, workflows: [] }),
    };
  const c = contractCandidates(tree.paths);
  // Workflows are opened only for repos with contracts; other repos get "doesn't apply" from the list.
  const want = c.contracts > 0 || c.frameworks > 0 ? c.workflow : [];
  const texts = await Promise.all(want.map((p) => rawFile(tree.full, tree.branch, p)));
  const workflows = texts.filter((t): t is string => t !== null);
  return {
    status: "ok",
    ...contractSafety({ paths: tree.paths, truncated: tree.truncated, candidates: c, workflows }),
  };
}

/** Smart contract project hygiene evidence for one repo. Six-hour memory cache; failures are not kept. */
export function readContractSafety(owner: string, name: string): Promise<ContractReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve({ status: "error" });
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = read(owner, name).catch((): ContractReading => ({ status: "error" }));
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  void value.then((v) => {
    if ((v.status === "error" || !v.checked) && cache.get(k)?.value === value) cache.delete(k);
  });
  return value;
}
