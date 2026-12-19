import { readRepoEvidence } from "./agentsec.server";
import { passkeyEvidence, type PasskeyEvidence } from "./passkeys";

// Read live from GitHub when a dossier opens; kept in memory for six hours, never stored in the database.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const cache = new Map<string, { at: number; value: PasskeyReading }>();

export type PasskeyReading = { status: "ok"; result: PasskeyEvidence } | { status: "error" };

export async function readPasskeys(owner: string, name: string): Promise<PasskeyReading> {
  const k = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  // Shares the dependency list, README and topics read with the AI and agent security panel.
  const input = await readRepoEvidence(owner, name).catch(() => null);
  if (!input) return { status: "error" };
  const value: PasskeyReading = { status: "ok", result: passkeyEvidence(input) };
  if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
  cache.set(k, { at: Date.now(), value });
  return value;
}
