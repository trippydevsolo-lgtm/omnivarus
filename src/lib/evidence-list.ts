// The Early evidence tab (/calls/evidence): what it can sort and filter by, shared by the page and
// the server. The list is display only; the evidence itself feeds two Early Signal parts.
import { msg } from "@/i18n/messages";

export const EVIDENCE_PAGE_SIZE = 20;
/** Highest page the address accepts; the server clamps to the real last page. */
export const EVIDENCE_MAX_PAGE = 500;

export const EVIDENCE_SORTS = ["newest", "hn", "notable", "early"] as const;
export type EvidenceSort = (typeof EVIDENCE_SORTS)[number];

export const EVIDENCE_SORT_LABELS: Record<EvidenceSort, string> = {
  newest: msg("Newest check first"),
  hn: msg("Most HN points"),
  notable: msg("Most notable stargazers"),
  early: msg("Highest Early Signal"),
};

export const EVIDENCE_HAS = ["hn", "notable"] as const;
export type EvidenceHas = (typeof EVIDENCE_HAS)[number];

export const EVIDENCE_HAS_LABELS: Record<EvidenceHas | "any", string> = {
  any: msg("Any evidence"),
  hn: msg("On Hacker News"),
  notable: msg("Notable stargazers"),
};

export type EvidenceQuery = {
  page: number;
  sort: EvidenceSort;
  has?: EvidenceHas | undefined;
  sector?: string | undefined;
};
