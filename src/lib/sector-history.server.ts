/**
 * Records one closed UTC day of sector history per call, oldest missing day first, so the first
 * runs fill the days since stored star readings began and later runs add yesterday. Runs in the
 * Q-Day tick before its scan (which then waits ten minutes), inside the host's 10-second window: a cheap check returns at once when
 * every closed day is in, and a run that would pass its deadline stops before writing anything.
 */
import { readIntelRows } from "./radar.functions";
import { sectorIntel } from "./sector-intel";
import { SECTOR_NAMES } from "./sectors";
import { addDays, dayRows, fillFrom, isCloseOf, nextDayToRecord, utcDay } from "./sector-history";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

const PAGE = 1000;
const PARALLEL_PAGES = 4;
const MAX_PAGES = 10;

export type HistoryResult =
  | { status: "up-to-date" }
  | { status: "recorded"; day: string; sectors: number; withSignals: boolean }
  | { status: "out-of-time"; day: string };

export async function recordSectorDay(deadlineMs: number): Promise<HistoryResult> {
  const db = await admin();
  const [last, first] = await Promise.all([
    // At most FILL_DAYS × sectors rows, inside one page.
    db.from("sector_daily").select("day").gte("day", fillFrom(Date.now())).range(0, 999),
    db.from("repo_snapshots").select("taken_at").order("taken_at", { ascending: true }).limit(1),
  ]);
  if (last.error) throw new Error(last.error.message);
  if (first.error) throw new Error(first.error.message);
  const now = Date.now();
  const firstAt = first.data?.[0]?.taken_at;
  const day = nextDayToRecord(
    new Set((last.data ?? []).map((r) => r.day)),
    firstAt ? utcDay(Date.parse(firstAt)) : null,
    now,
  );
  if (!day) return { status: "up-to-date" };

  const [members, prevCloses, dayCloses] = await Promise.all([
    readIntelRows(),
    readCloses(addDays(day, -1)),
    readCloses(day),
  ]);
  if (Date.now() > deadlineMs) return { status: "out-of-time", day };

  const prev = new Map(prevCloses.map((c) => [c.repo_id, c.stars]));
  const close = new Map(dayCloses.map((c) => [c.repo_id, c.stars]));
  // Momentum and signals are today's catalogue: they stand for the day only right after it closed.
  const signals = isCloseOf(day, now) ? sectorIntel(members, SECTOR_NAMES, now) : null;
  const rows = dayRows(
    day,
    SECTOR_NAMES,
    members.filter((m): m is typeof m & { sector: string } => !!m.sector),
    prev,
    close,
    signals,
  );
  if (rows.length === 0) throw new Error(`no sector rows for ${day}`);
  const { error } = await db.from("sector_daily").upsert(rows, { onConflict: "day,sector" });
  if (error) throw new Error(error.message);
  return { status: "recorded", day, sectors: rows.length, withSignals: signals !== null };
}

/**
 * One day's last reading per repo. One read of a day takes about a second, so the first pages are
 * read side by side (a catalogue under PARALLEL_PAGES thousand repos), then any more one by one.
 */
async function readCloses(day: string) {
  const db = await admin();
  const page = (n: number) =>
    db
      .rpc("repo_day_close", { from_day: day, to_day: day })
      .range(n * PAGE, n * PAGE + PAGE - 1)
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        return data ?? [];
      });
  const pages = await Promise.all(Array.from({ length: PARALLEL_PAGES }, (_, n) => page(n)));
  const out = pages.flat();
  for (let n = PARALLEL_PAGES; n < MAX_PAGES && (pages.at(-1)?.length ?? 0) === PAGE; n++) {
    const more = await page(n);
    out.push(...more);
    pages.push(more);
  }
  return out;
}
