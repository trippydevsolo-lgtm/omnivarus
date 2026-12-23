// Weekly movers from stored rows only; never calls GitHub. Flagged and adult-content repos are left out, as on the Screener.
import { isListedRepo } from "@/lib/builders";
import { publicApiCache } from "@/lib/memo-cache";
import { callNumbers, moverSectors, rankMovers } from "@/lib/movers";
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

export async function loadMovers(sector: string | null) {
  return publicApiCache.get(`movers:${sector ?? "all"}`, async () => {
    const { rows, calls } = await base();
    const ranked = rankMovers<Row>(rows, calls, { sector });
    return {
      movers: await withSparks(ranked),
      sectors: moverSectors(rows),
      measured: rows.length,
      at: new Date().toISOString(),
    };
  });
}
