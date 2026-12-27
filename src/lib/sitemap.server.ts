// Stored catalogue reads for the sitemap. Never starts a GitHub lookup.
import { ADULT_FILTER } from "@/lib/adult";
import { originOf } from "@/lib/feeds";
import { publicDb } from "@/lib/radar.server";
import {
  parseRepoSitemapPage,
  pagesSitemapXml,
  repoSitemapFileCount,
  repoSitemapRange,
  reposSitemapXml,
  sitemapIndexXml,
  sitemapNotFound,
  sitemapResponse,
} from "@/lib/sitemap";

/** Same public-list filters as every other catalogue read: not flagged, not likely adult. */
function listedRepos() {
  return publicDb()
    .from("repos")
    .select("id", { count: "exact", head: true })
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics);
}

function listedRepoNames() {
  return publicDb()
    .from("repos")
    .select("full_name")
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics);
}

export async function countListedRepos(): Promise<number> {
  const { count } = await listedRepos();
  return count ?? 0;
}

export async function loadListedRepoNames(page: number): Promise<string[]> {
  const { from, to } = repoSitemapRange(page);
  const { data } = await listedRepoNames().order("id", { ascending: true }).range(from, to);
  return (data ?? []).map((r) => r.full_name);
}

export async function countCalls(): Promise<number> {
  const { count } = await publicDb().from("calls").select("id", { count: "exact", head: true });
  return count ?? 0;
}

export async function sitemapIndexGET(request: Request): Promise<Response> {
  const origin = originOf(request);
  const listed = await countListedRepos();
  return sitemapResponse(sitemapIndexXml(origin, listed));
}

export async function pagesSitemapGET(request: Request): Promise<Response> {
  const origin = originOf(request);
  const calls = await countCalls();
  return sitemapResponse(pagesSitemapXml(origin, calls));
}

export async function reposSitemapGET(request: Request, rawPage: string): Promise<Response> {
  const page = parseRepoSitemapPage(rawPage);
  if (page === null) return sitemapNotFound();
  const listed = await countListedRepos();
  const files = repoSitemapFileCount(listed);
  if (page > files) return sitemapNotFound();
  const names = await loadListedRepoNames(page);
  if (names.length === 0) return sitemapNotFound();
  return sitemapResponse(reposSitemapXml(originOf(request), names));
}
