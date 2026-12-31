import {
  installCommand,
  linksBack,
  packageGuesses,
  registryUrl,
  treeFacts,
  type PackageFact,
  type PackageGuess,
  type TreeFacts,
} from "./code-facts";
import { createMemoCache } from "./memo-cache";
import { rawFile, repoTree } from "./repo-tree.server";

// Read live when the Code tab opens; kept in memory for six hours, never stored in the database.
// The file list is the shared repoTree read (two GitHub API calls, also used by the Trust tab).
// Root manifests come from raw.githubusercontent.com (no API quota). At most one public registry
// read per manifest (npm, crates.io, PyPI), all free. Go modules need no read: the module path is
// the repo's own address. Never changes any Omnivarus score, label or Call.
export type CodeFactsReading = ({ status: "ok" } & CodeFacts) | { status: "error" };
export type CodeFacts = { tree: TreeFacts; packages: PackageFact[] };

const cache = createMemoCache({ ttlMs: 6 * 60 * 60 * 1000, max: 300 });
const UA = { "User-Agent": "omnivarus-radar (https://omnivarus.dev)" };

async function json<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { ...UA, Accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** The registry's entry for a guessed package, only when it links back to this repo. */
async function lookUp(g: PackageGuess, full: string): Promise<PackageFact | null> {
  let version: string | null = null;
  let ok = false;
  if (g.registry === "npm") {
    const name = g.name.startsWith("@")
      ? `@${encodeURIComponent(g.name.slice(1))}`
      : encodeURIComponent(g.name);
    const r = await json<{ version?: string; repository?: string | { url?: string } }>(
      `https://registry.npmjs.org/${name}/latest`,
    );
    const repo = typeof r?.repository === "string" ? r.repository : r?.repository?.url;
    // npm also accepts the "owner/name" and "github:owner/name" shorthands.
    const short = repo?.replace(/^github:/, "");
    ok = linksBack(repo, full) || short?.toLowerCase() === full.toLowerCase();
    version = r?.version ?? null;
  } else if (g.registry === "crates") {
    const r = await json<{
      crate?: {
        repository?: string | null;
        max_stable_version?: string | null;
        newest_version?: string;
      };
    }>(`https://crates.io/api/v1/crates/${encodeURIComponent(g.name)}`);
    ok = linksBack(r?.crate?.repository, full);
    version = r?.crate?.max_stable_version ?? r?.crate?.newest_version ?? null;
  } else if (g.registry === "pypi") {
    const r = await json<{
      info?: {
        version?: string;
        home_page?: string | null;
        project_urls?: Record<string, string> | null;
      };
    }>(`https://pypi.org/pypi/${encodeURIComponent(g.name)}/json`);
    const urls = [r?.info?.home_page, ...Object.values(r?.info?.project_urls ?? {})];
    ok = urls.some((u) => linksBack(u, full));
    version = r?.info?.version ?? null;
  } else {
    ok = linksBack(g.name, full);
  }
  return ok
    ? {
        registry: g.registry,
        name: g.name,
        version,
        install: installCommand(g),
        url: registryUrl(g),
      }
    : null;
}

async function read(owner: string, name: string): Promise<CodeFactsReading> {
  const tree = await repoTree(owner, name);
  if (!tree?.paths) return { status: "error" };
  const has = (p: string) => tree.paths!.includes(p);
  const get = (p: string) => (has(p) ? rawFile(tree.full, tree.branch, p) : Promise.resolve(null));
  const [packageJson, cargoToml, pyproject, setupPy, goMod] = await Promise.all([
    get("package.json"),
    get("Cargo.toml"),
    get("pyproject.toml"),
    get("setup.py"),
    get("go.mod"),
  ]);
  const guesses = packageGuesses({
    packageJson,
    cargoToml,
    pyproject,
    setupPy,
    goMod,
    paths: tree.paths,
  });
  const packages = (await Promise.all(guesses.map((g) => lookUp(g, tree.full)))).filter(
    (p): p is PackageFact => p !== null,
  );
  return { status: "ok", tree: treeFacts(tree.paths, tree.truncated), packages };
}

const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

/** Code facts for one repo. Six-hour memory cache; failures are not kept. */
export async function readCodeFacts(owner: string, name: string): Promise<CodeFactsReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return { status: "error" };
  const key = `${owner}/${name}`.toLowerCase();
  const value = await cache
    .get(key, () => read(owner, name))
    .catch((): CodeFactsReading => ({ status: "error" }));
  if (value.status === "error") cache.forget(key);
  return value;
}
