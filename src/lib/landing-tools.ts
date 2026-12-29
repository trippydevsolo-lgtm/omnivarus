// Public tools listed on the home "What is Omnivarus" chapter. Pure, so tests can check every href.
import { msg } from "@/i18n/messages";
import { docsHref } from "@/lib/docs-topics";

/** Compare page slots a–d, mirrored from src/routes/compare.tsx. */
export const COMPARE_MAX = 4;

export type LandingToolPath =
  | "/screener"
  | "/compare"
  | "/calls"
  | "/sectors"
  | "/movers"
  | "/authors"
  | "/graph"
  | "/watchlist"
  | "/scanner"
  | "/qday"
  | "/badge";

export type LandingTool =
  | { label: string; to: LandingToolPath; docs?: undefined }
  | { label: string; docs: "api" | "feeds"; to?: undefined };

/** Public tools only. Community rooms and admin pages stay off this list. */
export const LANDING_TOOLS: LandingTool[] = [
  { label: msg("Screener"), to: "/screener" },
  { label: msg("Compare"), to: "/compare" },
  { label: msg("Calls"), to: "/calls" },
  { label: msg("Sectors"), to: "/sectors" },
  { label: msg("Movers"), to: "/movers" },
  { label: msg("Builders"), to: "/authors" },
  { label: msg("Builder graph"), to: "/graph" },
  { label: msg("Watchlist"), to: "/watchlist" },
  { label: msg("Post-quantum scanner"), to: "/scanner" },
  { label: msg("Q-Day clock"), to: "/qday" },
  { label: msg("Badges and embeds"), to: "/badge" },
  { label: msg("Public API"), docs: "api" },
  { label: msg("RSS feeds"), docs: "feeds" },
];

/** Paths that must never appear in the home tools strip. */
export const LANDING_TOOLS_OMITTED = [
  "/community",
  "/community/rooms",
  "/admin/site",
  "/admin/reports",
  "/admin/clusters",
  "/admin/sectors",
  "/profile",
  "/auth",
] as const;

export function landingToolHref(tool: LandingTool): string {
  return tool.docs ? docsHref(tool.docs) : tool.to;
}

export const LANDING_FAQ_FAKE = {
  q: msg("How do you handle fake stars and malware lures?"),
  a: msg(
    "The malware guard and lure checks hide matching repos from lists. They stay stored, not deleted, and a flagged dossier still opens with a warning. The star check samples recent stargazer activity and counts new or empty accounts. These are signals: they can miss things, and they are not an audit. See the <0>malware guard</0> and <1>star check</1> notes in Docs.",
  ),
} as const;

export const LANDING_FAQ_ADVICE = {
  q: msg("Is this investment or financial advice?"),
  a: msg(
    "No. Omnivarus rates public code projects, not tokens or companies. <0>Read the disclaimer</0>.",
  ),
} as const;
