import { agentSecurity, type AgentSec } from "./agentsec";
import { gh, orgSecurityPolicy } from "./radar.server";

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

export type RepoEvidence = {
  purls: string[] | null;
  readme: string | null;
  topics: string[];
  securityPolicy: boolean;
  /** "repo": a file in this repo. "org": the owner's default in their public `.github` repo. */
  policySource: "repo" | "org" | null;
};

const inputs = new Map<string, { at: number; value: Promise<RepoEvidence | null> }>();

/**
 * The live GitHub reads the evidence panels share (dependency list, README, topics, SECURITY.md),
 * so a dossier with several panels reads each repo once. Six-hour memory cache; failures are not kept.
 */
export function readRepoEvidence(owner: string, name: string): Promise<RepoEvidence | null> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return Promise.resolve(null);
  const k = `${owner}/${name}`.toLowerCase();
  const hit = inputs.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = (async (): Promise<RepoEvidence | null> => {
    const base = `/repos/${owner}/${name}`;
    const repo = await gh<Repo>(base);
    if (!repo) return null;
    const [sbom, readme, root, dotGithub, docs] = await Promise.all([
      gh<Sbom>(`${base}/dependency-graph/sbom`),
      gh<Readme>(`${base}/readme`),
      gh<unknown>(`${base}/contents/SECURITY.md`),
      gh<unknown>(`${base}/contents/.github/SECURITY.md`),
      gh<unknown>(`${base}/contents/docs/SECURITY.md`),
    ]);
    const own = Boolean(root || dotGithub || docs);
    const org = own ? false : await orgSecurityPolicy(owner);
    return {
      purls: sbom
        ? sbom.sbom.packages
            .flatMap((p) => p.externalRefs ?? [])
            .filter((r) => r.referenceType === "purl")
            .map((r) => r.referenceLocator)
        : null,
      readme: decode(readme),
      topics: repo.topics ?? [],
      securityPolicy: own || org,
      policySource: own ? "repo" : org ? "org" : null,
    };
  })();
  if (inputs.size >= MAX) inputs.delete(inputs.keys().next().value as string);
  inputs.set(k, { at: Date.now(), value });
  void value.then(
    (v) => {
      if (!v && inputs.get(k)?.value === value) inputs.delete(k);
    },
    () => {
      if (inputs.get(k)?.value === value) inputs.delete(k);
    },
  );
  return value;
}

export async function readAgentSecurity(owner: string, name: string): Promise<AgentSecReading> {
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const input = await readRepoEvidence(owner, name).catch(() => null);
  if (!input) return { status: "error" };
  const value: AgentSecReading = { status: "ok", result: agentSecurity(input) };
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  return value;
}
