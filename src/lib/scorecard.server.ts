import { parseScorecard, previousNameCandidates, type Scorecard } from "./scorecard";

// Small per-instance cache so a busy dossier does not call the Scorecard API on every view.
// Scorecard rescans weekly, so six hours is plenty. Nothing is stored in the database.
const TTL_MS = 6 * 60 * 60 * 1000;
const MAX = 500;
const cache = new Map<string, { at: number; card: Scorecard }>();

const SAFE = /^[A-Za-z0-9._-]{1,100}$/;
const YEAR_MS = 365 * 86_400_000;

async function fetchCard(fullName: string): Promise<Scorecard> {
  try {
    const res = await fetch(`https://api.securityscorecards.dev/projects/github.com/${fullName}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return { status: "not-scanned" };
    if (!res.ok) return { status: "error" };
    return parseScorecard(await res.json()) ?? { status: "error" };
  } catch {
    return { status: "error" };
  }
}

type GhFile = { content?: string; encoding?: string } | null;
function fileText(f: GhFile): string {
  if (f?.encoding !== "base64" || !f.content) return "";
  try {
    const bytes = Uint8Array.from(atob(f.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return "";
  }
}

/**
 * Scorecard keeps a renamed or transferred repo under its old name until its list catches up.
 * GitHub does not list a repo's earlier names, so candidates come from github.com links in the
 * README now and, for repos older than a year, the README as it was a year ago. A candidate
 * counts only when GitHub redirects it to this same repository id.
 */
async function previousNames(owner: string, name: string): Promise<string[]> {
  const { gh } = await import("./radar.server");
  const full = `${owner}/${name}`;
  const repo = await gh<{ id: number; created_at: string }>(`/repos/${full}`);
  if (!repo) return [];
  const texts = [fileText(await gh<GhFile>(`/repos/${full}/readme`))];
  if (Date.now() - Date.parse(repo.created_at) > YEAR_MS) {
    const until = new Date(Date.now() - YEAR_MS).toISOString();
    const old = await gh<{ sha: string }[]>(`/repos/${full}/commits?per_page=1&until=${until}`);
    const sha = old?.[0]?.sha;
    if (sha) texts.unshift(fileText(await gh<GhFile>(`/repos/${full}/readme?ref=${sha}`)));
  }
  const confirmed: string[] = [];
  for (const candidate of previousNameCandidates(texts.join("\n"), owner, name)) {
    const [co, cn] = candidate.split("/");
    if (!co || !cn || !SAFE.test(co) || !SAFE.test(cn)) continue;
    const same = await gh<{ id: number }>(`/repos/${co}/${cn}`);
    if (same?.id === repo.id) confirmed.push(candidate);
  }
  return confirmed;
}

export async function readScorecard(owner: string, name: string): Promise<Scorecard> {
  if (!SAFE.test(owner) || !SAFE.test(name)) return { status: "not-scanned" };
  const key = `${owner}/${name}`.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.card;
  let card = await fetchCard(`${owner}/${name}`);
  if (card.status === "not-scanned") {
    try {
      for (const old of await previousNames(owner, name)) {
        const under = await fetchCard(old);
        if (under.status === "ok") {
          card = { ...under, filedUnder: old };
          break;
        }
      }
    } catch (e) {
      console.error("Scorecard previous-name lookup failed", e instanceof Error ? e.message : e);
    }
  }
  // Errors are not cached, so the next view tries again.
  if (card.status !== "error") {
    if (cache.size >= MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, { at: Date.now(), card });
  }
  return card;
}
