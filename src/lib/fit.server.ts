import { readRepoEvidence } from "./agentsec.server";
import { repoFit, type RepoFit } from "./fit";

export type RepoFitReading = { status: "ok"; result: RepoFit } | { status: "error" };

/**
 * Sign-in and crypto library families for one repo. Reuses the dependency list the agent and passkey
 * panels already read (six-hour memory cache there), so it adds no GitHub call. Never stored.
 */
export async function readRepoFit(owner: string, name: string): Promise<RepoFitReading> {
  const input = await readRepoEvidence(owner, name).catch(() => null);
  if (!input) return { status: "error" };
  return { status: "ok", result: repoFit(input.purls) };
}
