import {
  buildIntegrity,
  secretsHygiene,
  type BuildIntegrity,
  type SecretsHygiene,
  type Workflow,
} from "./buildsec";
import { gh } from "./radar.server";

// Read live from GitHub when a dossier opens; kept in memory for six hours, never stored in the database.
// File contents come from raw.githubusercontent.com (no API quota); only workflow YAML, .gitignore and
// .pre-commit-config.yaml are opened. Every other file is seen by name only.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const MAX_WORKFLOWS = 25;
const MAX_BYTES = 200_000;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type BuildSecReading =
  { status: "ok"; build: BuildIntegrity; secrets: SecretsHygiene } | { status: "error" };

type Repo = { default_branch: string; full_name: string };
type Tree = { tree: { path: string; type: string }[]; truncated?: boolean };
type Release = { assets?: { name: string }[] };

async function raw(full: string, ref: string, path: string): Promise<string | null> {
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

const cache = new Map<string, { at: number; value: Promise<BuildSecReading> }>();

async function read(owner: string, name: string): Promise<BuildSecReading> {
  const repo = await gh<Repo>(`/repos/${owner}/${name}`);
  if (!repo) return { status: "error" };
  const full = repo.full_name;
  const branch = repo.default_branch;
  const [tree, releases] = await Promise.all([
    gh<Tree>(`/repos/${full}/git/trees/${encodeURIComponent(branch)}?recursive=1`),
    gh<Release[]>(`/repos/${full}/releases?per_page=3`),
  ]);
  const paths = tree ? tree.tree.filter((t) => t.type === "blob").map((t) => t.path) : null;
  const wfPaths = (paths ?? []).filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(p));
  const has = (p: string) => (paths ?? []).includes(p);
  const [texts, gitignore, precommit] = await Promise.all([
    Promise.all(wfPaths.slice(0, MAX_WORKFLOWS).map((p) => raw(full, branch, p))),
    has(".gitignore") ? raw(full, branch, ".gitignore") : Promise.resolve(null),
    has(".pre-commit-config.yaml")
      ? raw(full, branch, ".pre-commit-config.yaml")
      : Promise.resolve(null),
  ]);
  const workflows: Workflow[] = wfPaths
    .slice(0, MAX_WORKFLOWS)
    .map((path, i) => ({ path, text: texts[i] ?? "" }))
    .filter((w) => w.text);
  const assets = releases ? releases.flatMap((r) => (r.assets ?? []).map((a) => a.name)) : null;
  return {
    status: "ok",
    build: buildIntegrity({
      workflows,
      workflowCount: wfPaths.length,
      releaseAssets: assets && assets.length > 0 ? assets : null,
    }),
    secrets: secretsHygiene({
      paths,
      truncated: Boolean(tree?.truncated),
      workflows,
      gitignore,
      precommit,
    }),
  };
}

/** CI/CD, cloud identity and secrets evidence for one repo. Six-hour memory cache; failures are not kept. */
export function readBuildSecurity(owner: string, name: string): Promise<BuildSecReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve({ status: "error" });
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = read(owner, name).catch((): BuildSecReading => ({ status: "error" }));
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  void value.then((v) => {
    if (v.status === "error" && cache.get(k)?.value === value) cache.delete(k);
  });
  return value;
}
