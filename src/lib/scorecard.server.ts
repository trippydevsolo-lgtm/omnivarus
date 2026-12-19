import { parseScorecard, type Scorecard } from "./scorecard";

// Small per-instance cache so a busy dossier does not call the Scorecard API on every view.
// Scorecard rescans weekly, so six hours is plenty. Nothing is stored in the database.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const cache = new Map<string, { at: number; card: Scorecard }>();

const SAFE = /^[A-Za-z0-9._-]{1,100}$/;

export async function readScorecard(owner: string, name: string): Promise<Scorecard> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return { status: "not-scanned" };
  const key = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.card;
  let card: Scorecard;
  try {
    const res = await fetch(
      `https://api.securityscorecards.dev/projects/github.com/${owner}/${name}`,
      { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) },
    );
    if (res.status === 404) card = { status: "not-scanned" };
    else if (!res.ok) card = { status: "error" };
    else card = parseScorecard(await res.json()) ?? { status: "error" };
  } catch {
    card = { status: "error" };
  }
  // Errors are not cached, so the next view tries again.
  if (card.status !== "error") {
    if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, { at: Date.now(), card });
  }
  return card;
}
