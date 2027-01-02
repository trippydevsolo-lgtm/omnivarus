// The Docs topics: which sub-page of /docs each section lives on. Pure, so links anywhere in the
// app can point at a section without loading the Docs text, and it is tested.
import { msg } from "@/i18n/messages";

export type DocsTopic = "start" | "signals" | "dossier" | "safety" | "pages" | "more";

/** Sub-page slugs in order. "start" is /docs itself; the rest are /docs/<slug>. */
export const DOCS_TOPICS: { slug: DocsTopic; title: string; text: string; ids: string[] }[] = [
  {
    slug: "start",
    title: msg("Start here"),
    text: msg("The name, how pages work, quick answers, warm-up and the limits of every number."),
    ids: ["name", "page-layout", "faq", "warming", "limitations", "legal"],
  },
  {
    slug: "signals",
    title: msg("Signals and calls"),
    text: msg("Snapshots, velocity, momentum, labels, Early Signal and how calls are graded."),
    ids: [
      "data-source",
      "snapshots",
      "backups",
      "movers",
      "sectors",
      "velocity",
      "momentum",
      "labels",
      "early-signal",
      "called-it",
      "builder-ratio",
      "changes",
      "december-2026",
    ],
  },
  {
    slug: "dossier",
    title: msg("Dossier checks"),
    text: msg("What each dossier panel checks: licences, supply chain, agents, builds, secrets."),
    ids: [
      "dossier",
      "licenses",
      "moved-repos",
      "evidence-levels",
      "sector-coverage",
      "adaptive-panels",
      "supply-chain",
      "dependency-safety",
      "infra-safety",
      "cpp-safety",
      "mobile-safety",
      "model-safety",
      "contract-safety",
      "agent-security",
      "build-integrity",
      "secrets-hygiene",
      "star-check",
      "identity-passkeys",
    ],
  },
  {
    slug: "safety",
    title: msg("Safety and Q-Day"),
    text: msg("Post-quantum readiness, the Q-Day scanner, disclosure and the malware guard."),
    ids: [
      "post-quantum",
      "qday",
      "our-own-encryption",
      "disclosure",
      "malware-guard",
      "adult-content",
      "not-featured",
    ],
  },
  {
    slug: "pages",
    title: msg("Pages and tools"),
    text: msg(
      "Compare, Builders, Community, Roadmap, Status, recovery, Watchlist, feeds and translation.",
    ),
    ids: [
      "compare",
      "compare-tray",
      "screener-export",
      "builders",
      "community",
      "roadmap",
      "status",
      "when-something-fails",
      "watchlist-export",
      "watchlist-changes",
      "shortcuts",
      "translate",
      "feeds",
      "live-updates",
      "open-source",
    ],
  },
  {
    slug: "more",
    title: msg("API and more"),
    text: msg("The public API, badges, the tamper-proof record and everything else."),
    // Every section not listed above lands here.
    ids: [],
  },
];

const OWNER = new Map(DOCS_TOPICS.flatMap((t) => t.ids.map((id) => [id, t.slug] as const)));

/** The sub-page a section id lives on. Unknown ids belong to "More". */
export const docsTopicOf = (id: string): DocsTopic => OWNER.get(id) ?? (id ? "more" : "start");

// Typed as the sub-page route so it spreads into <Link>; for "start" it is really { to: "/docs" },
// which the router treats the same way (the unused params are ignored).
export type DocsLinkProps = { to: "/docs/$topic"; params: { topic: string }; hash?: string };

/** Router props for a link to a Docs topic page, without a section. */
export function docsTopicTo(topic: DocsTopic): DocsLinkProps {
  return (
    topic === "start" ? { to: "/docs" } : { to: "/docs/$topic", params: { topic } }
  ) as DocsLinkProps;
}

/** Router props for a link to one Docs section (or to /docs with no id). */
export function docsTo(id?: string): DocsLinkProps {
  const base = docsTopicTo(id ? docsTopicOf(id) : "start");
  return id ? { ...base, hash: id } : base;
}

/** A plain href for a Docs section, for text links and emails. */
export const docsHref = (id?: string) => {
  const topic = id ? docsTopicOf(id) : "start";
  return `/docs${topic === "start" ? "" : `/${topic}`}${id ? `#${id}` : ""}`;
};
