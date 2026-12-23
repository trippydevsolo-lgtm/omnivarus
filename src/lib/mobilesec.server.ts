import {
  mobileCandidates,
  mobileSafety,
  type MobileFile,
  type MobileKind,
  type MobileSafety,
} from "./mobilesec";
import { rawFile, repoTree } from "./repo-tree.server";

// Read live when a dossier opens; kept in memory for six hours, never stored in the database.
// Uses the shared file list (no extra GitHub API calls when another panel already read it), then
// opens at most 42 config files (10 manifests, 5 network configs, 12 Gradle files, 10 Info.plist,
// 5 entitlements) from raw.githubusercontent.com, which has no API quota. Repos with no Android or
// iOS app open nothing.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type MobileReading = ({ status: "ok" } & MobileSafety) | { status: "error" };

const cache = new Map<string, { at: number; value: Promise<MobileReading> }>();

async function read(owner: string, name: string): Promise<MobileReading> {
  const tree = await repoTree(owner, name);
  if (!tree) return { status: "error" };
  if (!tree.paths)
    return {
      status: "ok",
      ...mobileSafety({ paths: null, truncated: false, files: [], candidates: null }),
    };
  const c = mobileCandidates(tree.paths);
  const base = { paths: tree.paths, truncated: tree.truncated, candidates: c };
  const pre = mobileSafety({ ...base, files: [] });
  if (!pre.applies) return { status: "ok", ...pre };
  const jobs: { path: string; kind: MobileKind }[] = (
    ["manifest", "netconfig", "gradle", "plist", "entitlements"] as const
  ).flatMap((kind) => c[kind].map((path) => ({ path, kind })));
  const texts = await Promise.all(jobs.map((j) => rawFile(tree.full, tree.branch, j.path)));
  const files: MobileFile[] = [];
  jobs.forEach((j, i) => {
    const text = texts[i];
    if (text) files.push({ ...j, text });
  });
  return { status: "ok", ...mobileSafety({ ...base, files }) };
}

/** Mobile app safety evidence for one repo. Six-hour memory cache; failures are not kept. */
export function readMobileSafety(owner: string, name: string): Promise<MobileReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve({ status: "error" });
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = read(owner, name).catch((): MobileReading => ({ status: "error" }));
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  void value.then((v) => {
    if ((v.status === "error" || !v.checked) && cache.get(k)?.value === value) cache.delete(k);
  });
  return value;
}
