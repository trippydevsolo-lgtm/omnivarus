import { cppCandidates, cppSafety, type CppFile, type CppKind, type CppSafety } from "./cppsec";
import { rawFile, repoTree } from "./repo-tree.server";

// Read live when a dossier opens; kept in memory for six hours, never stored in the database.
// Uses the shared file list (no extra GitHub API calls when another panel already read it), then
// opens at most 85 files (20 build files, 25 workflows, 40 sampled sources) from
// raw.githubusercontent.com, which has no API quota. Repos without C or C++ open nothing.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type CppReading = ({ status: "ok" } & CppSafety) | { status: "error" };

const cache = new Map<string, { at: number; value: Promise<CppReading> }>();

async function read(owner: string, name: string): Promise<CppReading> {
  const tree = await repoTree(owner, name);
  if (!tree) return { status: "error" };
  if (!tree.paths)
    return {
      status: "ok",
      ...cppSafety({ paths: null, truncated: false, files: [], candidates: null }),
    };
  const c = cppCandidates(tree.paths);
  const base = { paths: tree.paths, truncated: tree.truncated, candidates: c };
  const pre = cppSafety({ ...base, files: [] });
  if (!pre.applies) return { status: "ok", ...pre };
  const jobs: { path: string; kind: CppKind }[] = (
    ["build", "workflow", "source"] as const
  ).flatMap((kind) => c[kind].map((path) => ({ path, kind })));
  const texts = await Promise.all(jobs.map((j) => rawFile(tree.full, tree.branch, j.path)));
  const files: CppFile[] = [];
  jobs.forEach((j, i) => {
    const text = texts[i];
    if (text) files.push({ ...j, text });
  });
  return { status: "ok", ...cppSafety({ ...base, files }) };
}

/** C and C++ memory-safety evidence for one repo. Six-hour memory cache; failures are not kept. */
export function readCppSafety(owner: string, name: string): Promise<CppReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve({ status: "error" });
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = read(owner, name).catch((): CppReading => ({ status: "error" }));
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  void value.then((v) => {
    if ((v.status === "error" || !v.checked) && cache.get(k)?.value === value) cache.delete(k);
  });
  return value;
}
