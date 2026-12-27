// Stored catalogue reads for the sitemap. Never starts a GitHub lookup.
import { ADULT_FILTER } from "@/lib/adult";
import { originOf } from "@/lib/feeds";
import { publicDb } from "@/lib/radar.server";
import { reportError } from "@/lib/sentry";
import {
  parseRepoSitemapPage,
  pagesSitemapXml,
  repoSitemapFileCount,
  repoSitemapRange,
  reposSitemapXml,
  sitemapIndexXml,
  sitemapNotFound,
  sitemapResponse,
  sitemapUnavailable,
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

function readFailed(what: string, message: string): never {
  throw new Error(`Sitemap ${what} failed: ${message}`);
}

export async function countListedRepos(): Promise<number> {
  const { count, error } = await listedRepos();
  if (error) readFailed("repo count", error.message);
  return count ?? 0;
}

export async function loadListedRepoNames(page: number): Promise<string[]> {
  const { from, to } = repoSitemapRange(page);
  const { data, error } = await listedRepoNames().order("id", { ascending: true }).range(from, to);
  if (error) readFailed("repo page", error.message);
  return (data ?? []).map((r) => r.full_name);
}

export async function countCalls(): Promise<number> {
  const { count, error } = await publicDb()
    .from("calls")
    .select("id", { count: "exact", head: true });
  if (error) readFailed("calls count", error.message);
  return count ?? 0;
}

function sitemapReadFailed(request: Request, error: unknown): Response {
  reportError(error instanceof Error ? error : new Error(String(error)), {
    runtime: "server",
    url: request.url,
    where: "job:sitemap",
  });
  return sitemapUnavailable();
}

export async function sitemapIndexGET(request: Request): Promise<Response> {
  try {
    const origin = originOf(request);
    const listed = await countListedRepos();
    return sitemapResponse(sitemapIndexXml(origin, listed));
  } catch (error) {
    return sitemapReadFailed(request, error);
  }
}

export async function pagesSitemapGET(request: Request): Promise<Response> {
  try {
    const origin = originOf(request);
    const calls = await countCalls();
    return sitemapResponse(pagesSitemapXml(origin, calls));
  } catch (error) {
    return sitemapReadFailed(request, error);
  }
}

export async function reposSitemapGET(request: Request, rawPage: string): Promise<Response> {
  const page = parseRepoSitemapPage(rawPage);
  if (page === null) return sitemapNotFound();
  try {
    const listed = await countListedRepos();
    const files = repoSitemapFileCount(listed);
    if (page > files) return sitemapNotFound();
    const names = await loadListedRepoNames(page);
    if (names.length === 0) return sitemapNotFound();
    return sitemapResponse(reposSitemapXml(originOf(request), names));
  } catch (error) {
    return sitemapReadFailed(request, error);
  }
}
