import { depSafety, OSV_MAX, pinnedDeps, type DepSafety } from "./depsec";
import { gh } from "./radar.server";

// Read live when a dossier opens; kept in memory for six hours, never stored in the database.
// One GitHub API call (the dependency list). package.json, setup.py and requirements.txt come from
// raw.githubusercontent.com (no API quota) and are read as text, never run. OSV is free and public.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const MAX_BYTES = 200_000;
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type DepSafetyReading = ({ status: "ok" } & DepSafety) | { status: "error" };

type Sbom = {
  sbom: { packages: { externalRefs?: { referenceType: string; referenceLocator: string }[] }[] };
};

async function raw(full: string, path: string): Promise<string | null> {
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${full}/HEAD/${path}`, {
      headers: { "User-Agent": "omnivarus-radar" },
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text;
  } catch {
    return null;
  }
}

async function osv(purls: string[]): Promise<string[][] | null> {
  if (purls.length === 0) return [];
  try {
    const res = await fetch("https://api.osv.dev/v1/querybatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ queries: purls.map((purl) => ({ package: { purl } })) }),
    });
    if (!res.ok) {
      console.error(`OSV request failed [${res.status}]`);
      return null;
    }
    const body = (await res.json()) as { results: { vulns?: { id: string }[] }[] };
    return body.results.map((r) => (r.vulns ?? []).map((v) => v.id));
  } catch (error) {
    console.error("OSV request failed", error);
    return null;
  }
}

async function read(owner: string, name: string): Promise<DepSafetyReading> {
  const full = `${owner}/${name}`;
  const [sbom, packageJson, setupPy, requirements] = await Promise.all([
    gh<Sbom>(`/repos/${full}/dependency-graph/sbom`),
    raw(full, "package.json"),
    raw(full, "setup.py"),
    raw(full, "requirements.txt"),
  ]);
  const purls = sbom
    ? sbom.sbom.packages
        .flatMap((p) => p.externalRefs ?? [])
        .filter((r) => r.referenceType === "purl")
        .map((r) => r.referenceLocator)
    : null;
  const sent = purls ? pinnedDeps(purls).slice(0, OSV_MAX) : [];
  const ids = purls ? await osv(sent.map((d) => d.purl)) : null;
  return {
    status: "ok",
    ...depSafety({ purls, osv: ids ? { sent, ids } : null, packageJson, setupPy, requirements }),
  };
}

const cache = new Map<string, { at: number; value: Promise<DepSafetyReading> }>();

/** Dependency safety evidence for one repo. Six-hour memory cache; failures are not kept. */
export function readDependencySafety(owner: string, name: string): Promise<DepSafetyReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve({ status: "error" });
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = read(owner, name).catch((): DepSafetyReading => ({ status: "error" }));
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  void value.then((v) => {
    if (v.status === "error" && cache.get(k)?.value === value) cache.delete(k);
  });
  return value;
}
