// Weekly movers from stored rows only; never calls GitHub. Flagged and adult-content repos are left out, as on the Screener.
import { isListedRepo } from "@/lib/builders";
import { publicApiCache } from "@/lib/memo-cache";
import { snapshotGet } from "@/lib/page-snapshots.server";
import { clampPage } from "@/lib/pager";
import {
  callNumbers,
  MOVERS_PAGE_SIZE,
  moverSectors,
  rankMovers,
  type MoverSort,
} from "@/lib/movers";
import { LIST_COLS, publicDb, withSparks } from "@/lib/radar.server";

type Row = Awaited<ReturnType<typeof readRows>>["rows"][number];

async function readRows() {
  const db = publicDb();
  const rows = [];
  // Paged: PostgREST returns at most 1,000 rows a request. Ordered by id so pages never overlap.
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await db
      .from("repos")
      .select(LIST_COLS)
      .eq("flagged", false)
      .eq("v7d_measured", true)
      .gt("v7d", 0)
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error("Movers unavailable");
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const { data: calls } = await db.from("calls").select("id, repo_id, called_at").limit(5000);
  return {
    rows: rows.filter((r) => isListedRepo({ ...r, flagged: !!r.flagged })),
    calls: callNumbers(calls ?? []),
  };
}

const base = () => publicApiCache.get("movers:base", readRows);

type Opts = { sector: string | null; sort: MoverSort; asc: boolean; page: number };

/** One page of movers in the chosen order. Ranks follow that order; sparks are read for the shown page only. */
export const MOVERS_SNAPSHOT_MAX_AGE_MS = 10 * 60 * 1000;
/** Saved key for the unfiltered first page in one order; other pages and sectors build live. */
export const moversSnapshotKey = (sort: MoverSort, asc: boolean) =>
  `movers:v1:${sort}:${asc ? "asc" : "desc"}`;

export async function loadMovers(opts: Opts) {
  const { sector, sort, asc, page } = opts;
  return publicApiCache.get(`movers:${sector ?? "all"}:${sort}:${asc ? 1 : 0}:${page}`, () =>
    sector === null && page <= 1
      ? snapshotGet(moversSnapshotKey(sort, asc), MOVERS_SNAPSHOT_MAX_AGE_MS, () =>
          buildMovers(opts),
        )
      : buildMovers(opts),
  );
}

/** One page of movers, built from stored rows. */
export async function buildMovers({ sector, sort, asc, page }: Opts) {
  return (async () => {
    const { rows, calls } = await base();
    const all = rankMovers<Row>(rows, calls, { sector, sort, asc, limit: Infinity });
    const pages = Math.max(1, Math.ceil(all.length / MOVERS_PAGE_SIZE));
    const p = clampPage(page, pages);
    const offset = (p - 1) * MOVERS_PAGE_SIZE;
    return {
      movers: await withSparks(all.slice(offset, offset + MOVERS_PAGE_SIZE)),
      offset,
      page: p,
      pages,
      total: all.length,
      sectors: moverSectors(rows),
      measured: rows.length,
      at: new Date().toISOString(),
    };
  })();
}
