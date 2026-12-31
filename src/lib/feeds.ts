// Shared helpers for the sitemap and RSS feeds.
import { HOURLY_CACHE_CONTROL } from "@/lib/http-cache";

export const xmlEsc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!,
  );

// The public address (custom domain since 19 Dec 2026). Sitemap, feed, canonical and share links
// always use it, whichever host served the request, so the old lovable.app address or a preview
// address never ends up in front of a search engine. The old address still serves the site.
export const SITE_ORIGIN = "https://omnivarus.dev";

// The main address of a page, without query string or trailing slash (the home page keeps "/").
// Each segment is percent-encoded once (a router may hand over "/sector/Coding Agents" decoded),
// so the canonical matches the sitemap's "/sector/Coding%20Agents" exactly and never holds a raw space.
const encodeSegment = (seg: string) => {
  let raw = seg;
  try {
    raw = decodeURIComponent(seg);
  } catch {
    // Malformed escape: encode it as it stands.
  }
  return encodeURIComponent(raw);
};
export const canonicalUrl = (pathname: string) => {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  const encoded = (p || "/").split("/").map(encodeSegment).join("/");
  return `${SITE_ORIGIN}${encoded || "/"}`;
};

/**
 * Preview text for og:title and og:description. Hosting copies those tags into twitter:title and
 * twitter:description and escapes them a second time, so a straight ' " or & showed up on X as
 * "&#x27;", "&quot;" or "&amp;". Typographic quotes and "and" need no escaping, so they survive.
 */
export function previewText(s: string): string {
  return s
    .replace(/(^|[\s([])'/g, "$1\u2018")
    .replace(/'/g, "\u2019")
    .replace(/(^|[\s([])"/g, "$1\u201c")
    .replace(/"/g, "\u201d")
    .replace(/\s*&\s*/g, " and ")
    .replace(/</g, "\u2039")
    .replace(/>/g, "\u203a");
}

/**
 * The UTC hour, as yyyymmddhh. Discord, X and Slack keep a preview picture for as long as its
 * address stays the same, so a card shared on 28 Dec still read "1 graded" on 31 Dec. Adding the
 * hour to the address makes them fetch the current picture when they next read the page; the
 * picture routes ignore it. The numbers on every picture change at most once an hour.
 */
export const shareStamp = (now: Date) => now.toISOString().slice(0, 13).replace(/[-T]/g, "");

/**
 * Meta tags for a page's own link-preview picture (1200×630 PNG). `path` is an
 * /api/public/og/… route. Only pages with their own picture call this; the root never does.
 */
export function shareImage(path: string, alt: string, now: Date = new Date()) {
  const url = `${SITE_ORIGIN}${path}${path.includes("?") ? "&" : "?"}v=${shareStamp(now)}`;
  return [
    { property: "og:image", content: url },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: alt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: url },
  ];
}

export const originOf = (_request: Request) => SITE_ORIGIN;

export const repoPath = (fullName: string) =>
  `/repo/${fullName.split("/").map(encodeURIComponent).join("/")}`;

export function xmlResponse(
  body: string,
  type: "application/xml" | "application/rss+xml",
  cacheControl = HOURLY_CACHE_CONTROL,
) {
  return new Response(body, {
    headers: {
      "content-type": `${type}; charset=utf-8`,
      "cache-control": cacheControl,
    },
  });
}

export function rss({
  origin,
  path,
  title,
  description,
  items,
}: {
  origin: string;
  path: string;
  title: string;
  description: string;
  items: {
    title: string;
    link: string;
    guid: string;
    date: string;
    body: string;
    category?: string;
  }[];
}) {
  const latest = items[0]?.date ?? new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${xmlEsc(title)}</title>
<link>${origin}/</link>
<description>${xmlEsc(description)}</description>
<language>en</language>
<lastBuildDate>${new Date(latest).toUTCString()}</lastBuildDate>
<atom:link href="${origin}${path}" rel="self" type="application/rss+xml"/>
${items
  .map(
    (i) => `<item>
<title>${xmlEsc(i.title)}</title>
<link>${xmlEsc(i.link)}</link>
<guid isPermaLink="false">${xmlEsc(i.guid)}</guid>
<pubDate>${new Date(i.date).toUTCString()}</pubDate>${i.category ? `\n<category>${xmlEsc(i.category)}</category>` : ""}
<description>${xmlEsc(i.body)}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>`;
}
