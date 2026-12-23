/**
 * Saved answers for the slowest public reads (Status, Homepage, Builders), kept in the
 * `page_snapshots` table. Why: busy pages run on many short-lived server instances, so
 * in-memory caches rarely hit, and Cloudflare's Cache API does not keep anything on this host
 * (every live request missed). A row in the database is shared by every instance.
 *
 * The hourly tick refreshes these rows (see `refreshSnapshots`), so visitors normally read one
 * saved row. When a row is missing or older than its limit, the visitor's request builds the
 * answer as before and saves it. Only public data goes in, never anything per visitor. If the
 * table is missing or a read fails, the page simply builds its answer live. Bump a key's version
 * when the shape of its answer changes, so a new release never reads an old answer.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { publicDb } from "./radar.server";
import { mark } from "./server-timing";

type Row = { value: unknown; built_at: string };

const admin = async () =>
  (await import("@/integrations/supabase/client.server"))
    .supabaseAdmin as unknown as SupabaseClient;

// The table is newer than the generated types; it is read and written only through this file.
const untyped = (db: unknown) => db as SupabaseClient;

export const snapshotStats = { hits: 0, stale: 0, misses: 0, errors: 0 };

/** Age in ms of a saved row, or Infinity when it has no usable time. */
export function ageMs(builtAt: string | null | undefined, now = Date.now()): number {
  const t = builtAt ? Date.parse(builtAt) : NaN;
  return Number.isFinite(t) ? Math.max(0, now - t) : Infinity;
}

export async function readSnapshot(key: string): Promise<Row | null> {
  const { data, error } = await untyped(publicDb())
    .from("page_snapshots")
    .select("value, built_at")
    .eq("key", key)
    .maybeSingle();
  if (error) throw new Error("snapshot read failed");
  return (data as Row | null) ?? null;
}

export async function writeSnapshot(key: string, value: unknown): Promise<void> {
  const { error } = await (
    await admin()
  )
    .from("page_snapshots")
    .upsert({ key, value, built_at: new Date().toISOString() });
  if (error) throw new Error("snapshot write failed");
}

/**
 * The saved answer for `key` when it is younger than `maxAgeMs`, else `load()`'s answer, which
 * is then saved for the next visitor. Errors in `load` are never saved.
 */
export async function snapshotGet<T>(
  key: string,
  maxAgeMs: number,
  load: () => Promise<T>,
  io: { read: typeof readSnapshot; write: typeof writeSnapshot } = {
    read: readSnapshot,
    write: writeSnapshot,
  },
): Promise<T> {
  const t0 = performance.now();
  try {
    const row = await io.read(key);
    if (row && ageMs(row.built_at) < maxAgeMs) {
      snapshotStats.hits++;
      mark("snap", performance.now() - t0, `${key} hit`);
      return row.value as T;
    }
    if (row) snapshotStats.stale++;
    else snapshotStats.misses++;
  } catch {
    snapshotStats.errors++;
  }
  const t1 = performance.now();
  const value = await load();
  mark("db", performance.now() - t1, key);
  try {
    await io.write(key, value);
  } catch {
    snapshotStats.errors++;
  }
  mark("snap", performance.now() - t0, `${key} miss`);
  return value;
}
