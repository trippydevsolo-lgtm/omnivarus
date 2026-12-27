import { callDay, loadRepoCall } from "@/lib/call-stamp.server";
import { readScan } from "@/lib/pq.server";
import { publicDb, withSparks } from "@/lib/radar.server";
import type { EmbedRepo } from "@/lib/embed";
import { HOURLY_CACHE_CONTROL } from "@/lib/http-cache";
import { publicApiCache } from "@/lib/memo-cache";

const VALID = /^[A-Za-z0-9_.-]{1,100}$/;
const COLS =
  "id, full_name, description, language, stars, momentum, v1h, v24h, v7d, v1h_measured, v24h_measured, v7d_measured, flagged" as const;

export const validName = (owner: string, name: string) => VALID.test(owner) && VALID.test(name);

/**
 * One repo's stored readings for a badge, card or widget. Never calls GitHub.
 * withQday also reads its stored Q-Day report; sparks adds the recent star counts.
 */
export function loadEmbedRepo(
  owner: string,
  name: string,
  opts: { qday?: boolean; spark?: boolean } = {},
): Promise<EmbedRepo | null> {
  const key = `embed:${owner.toLowerCase()}/${name.toLowerCase()}:${opts.qday ? 1 : 0}${opts.spark ? 1 : 0}`;
  return publicApiCache.get(key, () => readEmbedRepo(owner, name, opts));
}

async function readEmbedRepo(
  owner: string,
  name: string,
  opts: { qday?: boolean; spark?: boolean },
): Promise<EmbedRepo | null> {
  if (!validName(owner, name)) return null;
  const full = `${owner}/${name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data, error } = await publicDb()
    .from("repos")
    .select(COLS)
    .ilike("full_name", full)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const spark = opts.spark && !data.flagged ? ((await withSparks([data]))[0]?.spark ?? []) : [];
  let pq: number | null | undefined;
  if (opts.qday && !data.flagged) {
    const scan = await readScan(owner, name);
    pq = scan ? scan.score : undefined;
  }
  const call = data.flagged ? null : await loadRepoCall(data.id);
  return {
    ...data,
    flagged: !!data.flagged,
    spark,
    pq,
    call: call && { n: call.n, at: callDay(call.called_at) },
  };
}

export const embedHeaders = (
  type: string,
  cacheControl = HOURLY_CACHE_CONTROL,
): Record<string, string> => ({
  "content-type": type,
  "cache-control": cacheControl,
  "access-control-allow-origin": "*",
  "x-content-type-options": "nosniff",
  // A badge or card opened on its own can never run a script, even if a repo's text slipped past escaping.
  ...(type.startsWith("image/svg")
    ? { "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" }
    : {}),
});
