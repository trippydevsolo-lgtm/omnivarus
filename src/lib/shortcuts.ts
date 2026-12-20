// Keyboard shortcuts, in one place: the listener (src/components/shortcuts.tsx) and the Help panel read this list.
import { interpolate } from "@/i18n/format";
import { msg } from "@/i18n/messages";
export const GO_KEYS = {
  h: { to: "/", label: "Home" },
  s: { to: "/screener", label: "Screener" },
  c: { to: "/calls", label: msg("Called it") },
  b: { to: "/authors", label: "Builders" },
  w: { to: "/watchlist", label: "Watchlist" },
  x: { to: "/compare", label: "Compare" },
  q: { to: "/qday", label: "Q-Day" },
  r: { to: "/roadmap", label: "Roadmap" },
  m: { to: "/docs", label: "Method" },
} as const;

export type GoKey = keyof typeof GO_KEYS;

/** How long after "g" the second key still counts. */
export const GO_WINDOW_MS = 1200;

/** The destination for the second key of a "g then letter" shortcut, or null. */
export function goTarget(key: string): (typeof GO_KEYS)[GoKey] | null {
  const k = key.toLowerCase();
  return k in GO_KEYS ? GO_KEYS[k as GoKey] : null;
}

export const SHORTCUT_LIST: [string, string][] = [
  ["/", msg("Search repos, builders and answers")],
  ["?", msg("Quick answers")],
  ...Object.entries(GO_KEYS).map(([k, v]): [string, string] => [
    `g ${k}`,
    interpolate(msg("Go to {label}"), { label: v.label }),
  ]),
  ["← →", msg("Step through radar pop-ups and chart readings")],
];
