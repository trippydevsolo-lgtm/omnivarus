import type { CSSProperties } from "react";

// Landing page chapters and the small maths behind its reveal effects. Pure, so it is tested.

import { earlyView } from "@/lib/early";
import { msg } from "@/i18n/messages";

export const CHAPTERS = [
  { id: "what", label: msg("What it is") },
  { id: "radar", label: msg("Live radar") },
  { id: "early", label: msg("Early Signal") },
  { id: "sectors", label: msg("Sectors") },
  { id: "dossier", label: msg("Dossier") },
  { id: "qday", label: msg("Q-Day") },
  { id: "open", label: msg("Build with us") },
  { id: "method", label: msg("Method & FAQ") },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];

/** How each chapter arrives on screen; styles.css has one rule set per kind. */
export type RevealKind =
  | "rise"
  | "early"
  | "ping"
  | "feed"
  | "unfold"
  | "scan"
  | "graph"
  | "steps"
  | "fight"
  | "deal"
  | "heat"
  | "type";

/** "01" to "08", in page order. */
export function chapterNumber(id: ChapterId): string {
  const i = CHAPTERS.findIndex((c) => c.id === id);
  return String(i + 1).padStart(2, "0");
}

export function chapterLabel(id: ChapterId): string {
  return CHAPTERS.find((c) => c.id === id)?.label ?? id;
}

/** DOM id of a chapter section, used by the rail's links. */
export const chapterAnchor = (id: ChapterId) => `ch-${id}`;

/** Ease-out cubic: quick start, soft landing. */
export function easeOutCubic(p: number): number {
  const t = Math.min(1, Math.max(0, p));
  return 1 - Math.pow(1 - t, 3);
}

/** The number a count-up shows at progress p (0 to 1); always ends exactly on value. */
export function countAt(value: number, p: number): number {
  if (p >= 1) return value;
  return Math.round(value * easeOutCubic(p));
}

/** Spread on a landing <section> to make it a numbered chapter with a reveal. */
export function chapter(id: ChapterId, reveal: RevealKind = "rise") {
  return {
    id: chapterAnchor(id),
    "data-chapter": id,
    "data-reveal": reveal,
  } as const;
}

/** Stagger index for children of a reveal (read by styles.css as --i). */
export const stagger = (i: number) => ({ "--i": i }) as CSSProperties;

type EarlyRanked = {
  early_score: number | null;
  early_prev: number | null;
  early_days: number;
  early_conf: number | null;
  momentum: number;
};

/**
 * Home "Top 5 right now": re-rank the already-loaded radar rows by Early Signal.
 * Those rows were picked by momentum, so this is not the catalogue-wide Early Signal top 5.
 * Only a score `earlyView` would show counts; warming-up and thin scores sit after ready ones.
 * Ties keep the louder momentum. Display order only: stored scores are unchanged.
 */
export function rankByEarlySignal<T extends EarlyRanked>(repos: T[], n = 5): T[] {
  const shown = (r: T) => {
    const view = earlyView(r);
    return view.state === "ready" ? view.score : -1;
  };
  return [...repos].sort((a, b) => shown(b) - shown(a) || b.momentum - a.momentum).slice(0, n);
}
