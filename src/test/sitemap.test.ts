import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ADULT_FILTER } from "@/lib/adult";
import { repoPath, SITE_ORIGIN } from "@/lib/feeds";
import {
  parseRepoSitemapPage,
  pagesSitemapXml,
  REPO_SITEMAP_PAGE_SIZE,
  repoSitemapFileCount,
  repoSitemapRange,
  reposSitemapXml,
  SITEMAP_CACHE_CONTROL,
  SITEMAP_PAGES,
  sitemapIndexXml,
} from "@/lib/sitemap";
import { SECTOR_NAMES } from "@/lib/sectors";

type Call = [string, ...unknown[]];

const state = {
  repoCount: 0,
  repos: [] as { full_name: string }[],
  callCount: 0,
  countError: null as { message: string } | null,
  pageError: null as { message: string } | null,
  callsError: null as { message: string } | null,
  log: [] as Call[],
};

const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));

function mockQuery(table: string) {
  const q: {
    select: (...args: unknown[]) => typeof q;
    eq: (...args: unknown[]) => typeof q;
    not: (...args: unknown[]) => typeof q;
    or: (...args: unknown[]) => typeof q;
    order: (...args: unknown[]) => typeof q;
    range: (
      ...args: unknown[]
    ) => Promise<{ data: { full_name: string }[] | null; error: { message: string } | null }>;
    then: Promise<{
      count: number;
      data: null;
      error: { message: string } | null;
    }>["then"];
  } = {
    select: (...args) => {
      state.log.push(["select", table, ...args]);
      return q;
    },
    eq: (...args) => {
      state.log.push(["eq", table, ...args]);
      return q;
    },
    not: (...args) => {
      state.log.push(["not", table, ...args]);
      return q;
    },
    or: (...args) => {
      state.log.push(["or", table, ...args]);
      return q;
    },
    order: (...args) => {
      state.log.push(["order", table, ...args]);
      return q;
    },
    range: (...args) => {
      state.log.push(["range", table, ...args]);
      return Promise.resolve({
        data: state.pageError ? null : state.repos,
        error: state.pageError,
      });
    },
    then: (resolve, reject) =>
      Promise.resolve({
        count: table === "calls" ? state.callCount : state.repoCount,
        data: null,
        error: table === "calls" ? state.callsError : state.countError,
      }).then(resolve, reject),
  };
  return q;
}

vi.mock("@/lib/radar.server", () => ({
  publicDb: () => ({
    from: (table: string) => mockQuery(table),
  }),
}));

vi.mock("@/lib/sentry", () => sentry);

const { pagesSitemapGET, reposSitemapGET, sitemapIndexGET } = await import("@/lib/sitemap.server");

const req = (path: string) => new Request(`https://preview.example${path}`);

const listedFilters = (table = "repos") => [
  ["eq", table, "flagged", false],
  ["not", table, "full_name", "imatch", ADULT_FILTER.name],
  ["or", table, ADULT_FILTER.description],
  ["not", table, "topics", "ov", ADULT_FILTER.topics],
];

beforeEach(() => {
  state.repoCount = 0;
  state.repos = [];
  state.callCount = 0;
  state.countError = null;
  state.pageError = null;
  state.callsError = null;
  state.log = [];
  sentry.reportError.mockReset();
});

describe("repo sitemap paging", () => {
  it.each([
    [0, 0],
    [1, 1],
    [1000, 1],
    [1001, 2],
    [2390, 3],
  ] as const)("lists %i repos as %i files", (count, files) => {
    expect(repoSitemapFileCount(count)).toBe(files);
  });

  it("uses inclusive 1,000-row ranges starting at 0", () => {
    expect(REPO_SITEMAP_PAGE_SIZE).toBe(1000);
    expect(repoSitemapRange(1)).toEqual({ from: 0, to: 999 });
    expect(repoSitemapRange(2)).toEqual({ from: 1000, to: 1999 });
    expect(repoSitemapRange(3)).toEqual({ from: 2000, to: 2999 });
  });

  it("rejects out-of-range page tokens", () => {
    expect(parseRepoSitemapPage("1")).toBe(1);
    expect(parseRepoSitemapPage("3")).toBe(3);
    expect(parseRepoSitemapPage("0")).toBeNull();
    expect(parseRepoSitemapPage("-1")).toBeNull();
    expect(parseRepoSitemapPage("01")).toBeNull();
    expect(parseRepoSitemapPage("1.5")).toBeNull();
    expect(parseRepoSitemapPage("foo")).toBeNull();
    expect(parseRepoSitemapPage("")).toBeNull();
  });
});

describe("sitemap XML", () => {
  it("builds an index of pages.xml plus ceil(count/1000) repo files, with no lastmod", () => {
    const xml = sitemapIndexXml(SITE_ORIGIN, 2390);
    expect(xml).toContain(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/sitemaps/pages.xml</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/sitemaps/repos/1.xml</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/sitemaps/repos/2.xml</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/sitemaps/repos/3.xml</loc>`);
    expect(xml).not.toContain("/sitemaps/repos/4.xml");
    expect(xml).not.toContain("<lastmod>");
  });

  it("lists no repo files when the catalogue is empty", () => {
    const xml = sitemapIndexXml(SITE_ORIGIN, 0);
    expect(xml).toContain("/sitemaps/pages.xml");
    expect(xml).not.toContain("/sitemaps/repos/");
  });

  it("lists pages, Call receipts and encoded sector URLs, matching canonical encoding", () => {
    const xml = pagesSitemapXml(SITE_ORIGIN, 2);
    for (const p of SITEMAP_PAGES) expect(xml).toContain(`<loc>${SITE_ORIGIN}${p}</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/calls/1</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/calls/2</loc>`);
    expect(xml).not.toContain(`<loc>${SITE_ORIGIN}/calls/3</loc>`);
    for (const s of SECTOR_NAMES) {
      expect(xml).toContain(`<loc>${SITE_ORIGIN}/sector/${encodeURIComponent(s)}</loc>`);
    }
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/sector/AI%20%26%20Agents</loc>`);
    expect(xml).not.toContain("<lastmod>");
    expect(xml).not.toContain("/repo/");
  });

  it("lists repo URLs with the same encoding as dossier paths and no lastmod", () => {
    const xml = reposSitemapXml(SITE_ORIGIN, ["octo/cat", "org/foo bar"]);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}${repoPath("octo/cat")}</loc>`);
    expect(xml).toContain(`<loc>${SITE_ORIGIN}/repo/org/foo%20bar</loc>`);
    expect(xml).not.toContain("<lastmod>");
    expect((xml.match(/<url>/g) ?? []).length).toBe(2);
  });
});

describe("sitemap routes", () => {
  it("serves the index with cache headers and the matching repo files", async () => {
    state.repoCount = 2390;
    const res = await sitemapIndexGET(req("/sitemap.xml"));
    const body = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe(SITEMAP_CACHE_CONTROL);
    expect(body).toContain("/sitemaps/pages.xml");
    expect(body).toContain("/sitemaps/repos/1.xml");
    expect(body).toContain("/sitemaps/repos/3.xml");
    expect(body).not.toContain("/sitemaps/repos/4.xml");
    expect(body).not.toContain("<lastmod>");
    expect(state.log).toEqual(
      expect.arrayContaining([
        ["select", "repos", "id", { count: "exact", head: true }],
        ...listedFilters(),
      ]),
    );
  });

  it.each([0, 1000, 1001, 2390])("index lists ceil(%i/1000) repo files", async (count) => {
    state.repoCount = count;
    const body = await (await sitemapIndexGET(req("/sitemap.xml"))).text();
    const files = repoSitemapFileCount(count);
    expect((body.match(/\/sitemaps\/repos\/\d+\.xml/g) ?? []).length).toBe(files);
    if (files > 0) expect(body).toContain(`/sitemaps/repos/${files}.xml`);
    if (files > 0) expect(body).not.toContain(`/sitemaps/repos/${files + 1}.xml`);
  });

  it("serves pages.xml from stored calls only, with cache headers", async () => {
    state.callCount = 2;
    const res = await pagesSitemapGET(req("/sitemaps/pages.xml"));
    const body = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(SITEMAP_CACHE_CONTROL);
    expect(res.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(body).toContain(`${SITE_ORIGIN}/screener`);
    expect(body).toContain(`${SITE_ORIGIN}/calls/2`);
    expect(body).not.toContain("/repo/");
    expect(state.log.some((c) => c[0] === "select" && c[1] === "calls")).toBe(true);
  });

  it("loads each repo file with the current filters, id order and range, at most 1,000 URLs", async () => {
    state.repoCount = 2390;
    state.repos = Array.from({ length: 1000 }, (_, i) => ({ full_name: `owner/repo-${i}` }));
    const res = await reposSitemapGET(req("/sitemaps/repos/1.xml"), "1");
    const body = await res.text();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(SITEMAP_CACHE_CONTROL);
    expect((body.match(/<url>/g) ?? []).length).toBe(1000);
    expect(body).not.toContain("<lastmod>");
    expect(body).toContain(`${SITE_ORIGIN}${repoPath("owner/repo-0")}`);
    expect(state.log).toEqual(
      expect.arrayContaining([
        ["select", "repos", "full_name"],
        ...listedFilters(),
        ["order", "repos", "id", { ascending: true }],
        ["range", "repos", 0, 999],
      ]),
    );
    expect(state.log.some((c) => c[0] === "order" && c[2] === "momentum")).toBe(false);
  });

  it("asks for the second page with range 1000-1999", async () => {
    state.repoCount = 2390;
    state.repos = [{ full_name: "owner/next" }];
    const res = await reposSitemapGET(req("/sitemaps/repos/2.xml"), "2");
    expect(res.status).toBe(200);
    expect(state.log).toEqual(expect.arrayContaining([["range", "repos", 1000, 1999]]));
  });

  it.each(["0", "-1", "foo", "01", "1.5", ""])("returns 404 for out-of-range n=%j", async (n) => {
    state.repoCount = 2390;
    const res = await reposSitemapGET(req(`/sitemaps/repos/${n}.xml`), n);
    expect(res.status).toBe(404);
  });

  it("returns 404 when n is past the last file", async () => {
    state.repoCount = 2390;
    const res = await reposSitemapGET(req("/sitemaps/repos/4.xml"), "4");
    expect(res.status).toBe(404);
  });

  it("returns 404 when the catalogue is empty", async () => {
    state.repoCount = 0;
    const res = await reposSitemapGET(req("/sitemaps/repos/1.xml"), "1");
    expect(res.status).toBe(404);
  });

  it("returns 404 when a listed page comes back empty", async () => {
    state.repoCount = 1000;
    state.repos = [];
    const res = await reposSitemapGET(req("/sitemaps/repos/1.xml"), "1");
    expect(res.status).toBe(404);
  });

  it("returns 503 no-store when the repo count fails", async () => {
    state.countError = { message: "count unavailable" };
    const res = await sitemapIndexGET(req("/sitemap.xml"));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("retry-after")).toBe("300");
    expect(await res.text()).not.toContain("<sitemapindex");
    expect(sentry.reportError).toHaveBeenCalledTimes(1);
    expect(sentry.reportError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ runtime: "server", where: "job:sitemap" }),
    );
  });

  it("returns 503 when a repo page read fails", async () => {
    state.repoCount = 2390;
    state.pageError = { message: "page unavailable" };
    const res = await reposSitemapGET(req("/sitemaps/repos/1.xml"), "1");
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("retry-after")).toBe("300");
    expect(await res.text()).not.toContain("<urlset");
    expect(sentry.reportError).toHaveBeenCalledTimes(1);
  });

  it("returns 503 when the calls count fails", async () => {
    state.callsError = { message: "calls unavailable" };
    const res = await pagesSitemapGET(req("/sitemaps/pages.xml"));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.text()).not.toContain("<urlset");
    expect(sentry.reportError).toHaveBeenCalledTimes(1);
  });
});

describe("robots.txt", () => {
  it("still points crawlers at /sitemap.xml", () => {
    const robots = readFileSync("public/robots.txt", "utf8");
    expect(robots).toMatch(/^Sitemap: https:\/\/omnivarus\.dev\/sitemap\.xml$/m);
  });
});

describe("sitemap route files", () => {
  it("declares the index and child XML paths TanStack serves", () => {
    expect(readFileSync("src/routes/sitemap[.]xml.tsx", "utf8")).toContain(
      'createFileRoute("/sitemap.xml")',
    );
    expect(readFileSync("src/routes/sitemaps.pages[.]xml.tsx", "utf8")).toContain(
      'createFileRoute("/sitemaps/pages.xml")',
    );
    expect(readFileSync("src/routes/sitemaps.repos.{$n}[.]xml.tsx", "utf8")).toContain(
      'createFileRoute("/sitemaps/repos/{$n}.xml")',
    );
    const tree = readFileSync("src/routeTree.gen.ts", "utf8");
    expect(tree).toContain("path: '/sitemaps/pages.xml'");
    expect(tree).toContain("path: '/sitemaps/repos/{$n}.xml'");
  });

  it("never starts a GitHub lookup from sitemap code", () => {
    for (const f of [
      "src/lib/sitemap.ts",
      "src/lib/sitemap.server.ts",
      "src/routes/sitemap[.]xml.tsx",
      "src/routes/sitemaps.pages[.]xml.tsx",
      "src/routes/sitemaps.repos.{$n}[.]xml.tsx",
    ]) {
      expect(readFileSync(f, "utf8")).not.toMatch(/\bgh\(|api\.github\.com/);
    }
  });
});
