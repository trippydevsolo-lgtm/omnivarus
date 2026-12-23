// The Get your badge page: which repos have earned the Featured badge right now.
// Stored rows only; never calls GitHub. Flagged and adult-content repos are left out, as on the Screener.
import { isListedRepo } from "@/lib/builders";
import { callDay } from "@/lib/call-stamp.server";
import { loadEmbedRepo, validName } from "@/lib/embed.server";
import { publicApiCache } from "@/lib/memo-cache";
import { publicDb } from "@/lib/radar.server";
import { featuredBreakout, measuredMomentum } from "@/lib/signals";

export type FeaturedCall = { full_name: string; n: number; day: string };
export type FeaturedBreakout = { full_name: string; momentum: number; gain7d: number };
export type Featured = { called: FeaturedCall[]; breakout: FeaturedBreakout[] };

const COLS =
  "full_name, description, topics, flagged, stars, momentum, v1h, v24h, v7d, v1h_measured, v24h_measured, v7d_measured" as const;

export function loadFeatured(): Promise<Featured> {
  return publicApiCache.get("badge-page:featured", readFeatured);
}

async function readFeatured(): Promise<Featured> {
  const db = publicDb();
  const [calls, top] = await Promise.all([
    db
      .from("calls")
      .select("id, called_at, full_name, repo_id")
      .order("called_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(500),
    db
      .from("repos")
      .select(COLS)
      .eq("flagged", false)
      .order("momentum", { ascending: false })
      .limit(200),
  ]);
  // Numbered by time then id, the same order as /calls/<n>; a repo called twice shows its latest.
  const callRows = (calls.data ?? []).map((c, i) => ({ ...c, n: i + 1 }));
  const ids = [...new Set(callRows.map((c) => c.repo_id))];
  const listed = new Set<number>();
  if (ids.length) {
    const { data } = await db
      .from("repos")
      .select("id, full_name, description, topics, flagged")
      .in("id", ids);
    for (const r of data ?? []) if (isListedRepo({ ...r, flagged: !!r.flagged })) listed.add(r.id);
  }
  const latest = new Map<number, FeaturedCall>();
  for (const c of callRows)
    if (listed.has(c.repo_id))
      latest.set(c.repo_id, { full_name: c.full_name, n: c.n, day: callDay(c.called_at) });
  const called = [...latest.values()].sort((a, b) => b.n - a.n);
  const calledNames = new Set(called.map((c) => c.full_name.toLowerCase()));
  const breakout = (top.data ?? [])
    .filter((r) => isListedRepo({ ...r, flagged: !!r.flagged }))
    .filter((r) => !calledNames.has(r.full_name.toLowerCase()))
    .flatMap((r) => {
      const gain7d = featuredBreakout(r);
      return gain7d === null
        ? []
        : [{ full_name: r.full_name, momentum: Math.round(measuredMomentum(r) * 10) / 10, gain7d }];
    })
    .sort((a, b) => b.gain7d - a.gain7d)
    .slice(0, 12);
  return { called, breakout };
}

export type BadgeLookup =
  | { state: "invalid" }
  | { state: "untracked"; owner: string; name: string }
  | { state: "hidden"; owner: string; name: string }
  | { state: "tracked"; owner: string; name: string; full_name: string; featured: string | null };

/** Turns "owner/name" or a GitHub URL into a repo the badge builder can use. */
export function parseRepo(input: string): { owner: string; name: string } | null {
  const t = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  const [owner, name, ...rest] = t.split("/");
  if (!owner || !name || rest.length > 0 || !validName(owner, name)) return null;
  if (/^\.+$/.test(owner) || /^\.+$/.test(name)) return null;
  return { owner, name };
}

export async function lookupBadgeRepo(input: string): Promise<BadgeLookup> {
  const p = parseRepo(input);
  if (!p) return { state: "invalid" };
  const repo = await loadEmbedRepo(p.owner, p.name);
  if (!repo) return { state: "untracked", ...p };
  if (repo.flagged) return { state: "hidden", ...p };
  const [owner = p.owner, name = p.name] = repo.full_name.split("/");
  const featured = repo.call
    ? `called #${repo.call.n}`
    : featuredBreakout(repo) !== null
      ? "breakout"
      : null;
  return { state: "tracked", owner, name, full_name: repo.full_name, featured };
}
