import {
  infraCandidates,
  infraSafety,
  isWorkloadManifest,
  type InfraFile,
  type InfraKind,
  type InfraSafety,
} from "./infrasec";
import { rawFile, repoTree } from "./repo-tree.server";

// Read live when a dossier opens; kept in memory for six hours, never stored in the database.
// Uses the shared file list (no extra GitHub API calls when the build panel already read it), then
// opens at most 90 infra files from raw.githubusercontent.com, which has no API quota.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type InfraReading = ({ status: "ok" } & InfraSafety) | { status: "error" };

const cache = new Map<string, { at: number; value: Promise<InfraReading> }>();

async function read(owner: string, name: string): Promise<InfraReading> {
  const tree = await repoTree(owner, name);
  if (!tree) return { status: "error" };
  const empty = { docker: 0, compose: 0, k8s: 0, terraform: 0 };
  if (!tree.paths)
    return {
      status: "ok",
      ...infraSafety({ paths: null, truncated: false, files: [], seen: empty }),
    };
  const c = infraCandidates(tree.paths);
  const jobs: { path: string; kind: InfraKind }[] = (
    ["docker", "compose", "terraform", "k8s"] as const
  ).flatMap((kind) => c[kind].map((path) => ({ path, kind })));
  const texts = await Promise.all(jobs.map((j) => rawFile(tree.full, tree.branch, j.path)));
  const files: InfraFile[] = [];
  jobs.forEach((j, i) => {
    const text = texts[i];
    if (!text) return;
    if (j.kind === "k8s" && !isWorkloadManifest(text)) return;
    files.push({ ...j, text });
  });
  return {
    status: "ok",
    ...infraSafety({ paths: tree.paths, truncated: tree.truncated, files, seen: { ...c.seen } }),
  };
}

/** Dockerfile, Compose, Kubernetes and Terraform patterns for one repo. Six-hour memory cache; failures are not kept. */
export function readInfraSafety(owner: string, name: string): Promise<InfraReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve({ status: "error" });
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = read(owner, name).catch((): InfraReading => ({ status: "error" }));
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  void value.then((v) => {
    if ((v.status === "error" || !v.checked) && cache.get(k)?.value === value) cache.delete(k);
  });
  return value;
}
