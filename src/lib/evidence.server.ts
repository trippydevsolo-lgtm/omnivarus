// One page of the Early evidence list, from stored rows only (never calls GitHub or Hacker News).
// Same public filters as the Call board: flagged and adult-content repos are left out.
import { ADULT_FILTER } from "@/lib/adult";
import type { Ext } from "@/lib/early";
import { EVIDENCE_PAGE_SIZE, type EvidenceQuery } from "@/lib/evidence-list";
import { publicApiCache } from "@/lib/memo-cache";
import { clampPage } from "@/lib/pager";
import { publicDb } from "@/lib/radar.server";
import { SECTOR_NAMES } from "@/lib/sectors";

const COLS =
  "id, full_name, owner, name, sector, stars, early_score, early_days, early_conf, ext, ext_at" as const;

export type EvidenceRow = {
  id: number;
  full_name: string;
  owner: string;
  name: string;
  sector: string | null;
  stars: number;
  early_score: number | null;
  early_days: number | null;
  early_conf: number | null;
  ext_at: string | null;
  ext: Ext | null;
};

export type EvidencePage = {
  rows: EvidenceRow[];
  page: number;
  pages: number;
  total: number;
  /** Oldest check still on file, so the page can say how far back the list goes. */
  since: string | null;
};

const SORT_COLUMN = {
  newest: "ext_at",
  hn: "ext->hn->points",
  notable: "ext->notable->count",
  early: "early_score",
} as const;

export function loadEvidencePage(q: EvidenceQuery): Promise<EvidencePage> {
  const sector = q.sector && SECTOR_NAMES.includes(q.sector) ? q.sector : undefined;
  const key = `evidence:${q.sort}:${q.has ?? "any"}:${sector ?? "all"}:${q.page}`;
  return publicApiCache.get(key, () => readEvidencePage({ ...q, sector }));
}

async function readEvidencePage(q: EvidenceQuery): Promise<EvidencePage> {
  const db = publicDb();
  const base = () => {
    let b = db
      .from("repos")
      .select(COLS, { count: "exact" })
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics)
      .eq("not_featured", false)
      .not("ext", "is", null);
    if (q.has === "hn") b = b.gt("ext->hn->points", 0);
    else if (q.has === "notable") b = b.gt("ext->notable->count", 0);
    else b = b.or("ext->hn->points.gt.0,ext->notable->count.gt.0");
    if (q.sector) b = b.eq("sector", q.sector);
    return b;
  };
  const from = (Math.max(1, q.page) - 1) * EVIDENCE_PAGE_SIZE;
  const [res, oldest] = await Promise.all([
    base()
      .order(SORT_COLUMN[q.sort], { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .range(from, from + EVIDENCE_PAGE_SIZE - 1),
    db
      .from("repos")
      .select("ext_at")
      .not("ext_at", "is", null)
      .order("ext_at", { ascending: true })
      .limit(1),
  ]);
  // Asking past the last page returns an error (416) or no rows: count, then read the last real page.
  if ((res.error || (res.data ?? []).length === 0) && q.page > 1) {
    const head = await base().limit(0);
    const last = Math.max(1, Math.ceil((head.count ?? 0) / EVIDENCE_PAGE_SIZE));
    if (last < q.page) return readEvidencePage({ ...q, page: last });
  }
  if (res.error) throw new Error(res.error.message);
  const total = res.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / EVIDENCE_PAGE_SIZE));
  const page = clampPage(q.page, pages);
  return {
    rows: (res.data ?? []) as unknown as EvidenceRow[],
    page,
    pages,
    total,
    since: oldest.data?.[0]?.ext_at ?? null,
  };
}

export type EvidenceDay = {
  day: string;
  checked_at: string;
  hn_points: number;
  notable_count: number;
  hn_title: string | null;
  hn_id: string | null;
};

/** The newest days of one repo's evidence history (evidence_daily, add-only), newest first. */
export const EVIDENCE_HISTORY_DAYS = 60;

export function loadEvidenceHistory(repoId: number): Promise<EvidenceDay[]> {
  return publicApiCache.get(`evidence-history:${repoId}`, async () => {
    const res = await publicDb()
      .from("evidence_daily")
      .select("day, checked_at, hn_points, notable_count, ext")
      .eq("repo_id", repoId)
      .order("day", { ascending: false })
      .limit(EVIDENCE_HISTORY_DAYS);
    if (res.error) throw new Error("Evidence history unavailable");
    return (res.data ?? []).map((r) => {
      const hn = (r.ext as Ext | null)?.hn ?? null;
      return {
        day: r.day,
        checked_at: r.checked_at,
        hn_points: r.hn_points,
        notable_count: r.notable_count,
        hn_title: hn?.top_title ?? null,
        hn_id: hn?.top_id ?? null,
      };
    });
  });
}
