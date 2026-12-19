import { agentSecurity, type AgentSec } from "./agentsec";
import { gh } from "./radar.server";

// Read live from GitHub when a dossier opens; kept in memory for six hours, never stored in the database.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const cache = new Map<string, { at: number; value: AgentSecReading }>();
const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export type AgentSecReading = { status: "ok"; result: AgentSec } | { status: "error" };

type Sbom = {
  sbom: { packages: { externalRefs?: { referenceType: string; referenceLocator: string }[] }[] };
};
type Readme = { content?: string; encoding?: string };
type Repo = { topics?: string[]; full_name: string };

function decode(r: Readme | null): string | null {
  if (!r?.content || r.encoding !== "base64") return null;
  try {
    return Buffer.from(r.content, "base64").toString("utf8");
  } catch {
    return null;
  }
}

export async function readAgentSecurity(owner: string, name: string): Promise<AgentSecReading> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return { status: "error" };
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const base = `/repos/${owner}/${name}`;
  const repo = await gh<Repo>(base);
  if (!repo) return { status: "error" };
  const [sbom, readme, root, dotGithub, docs] = await Promise.all([
    gh<Sbom>(`${base}/dependency-graph/sbom`),
    gh<Readme>(`${base}/readme`),
    gh<unknown>(`${base}/contents/SECURITY.md`),
    gh<unknown>(`${base}/contents/.github/SECURITY.md`),
    gh<unknown>(`${base}/contents/docs/SECURITY.md`),
  ]);
  const purls = sbom
    ? sbom.sbom.packages
        .flatMap((p) => p.externalRefs ?? [])
        .filter((r) => r.referenceType === "purl")
        .map((r) => r.referenceLocator)
    : null;
  const value: AgentSecReading = {
    status: "ok",
    result: agentSecurity({
      purls,
      readme: decode(readme),
      topics: repo.topics ?? [],
      securityPolicy: Boolean(root || dotGithub || docs),
    }),
  };
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  return value;
}
