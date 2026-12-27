import { ADULT_FILTER, isAdult } from "@/lib/adult";
import { readScan } from "@/lib/pq.server";
import { publicDb } from "@/lib/radar.server";
import type { ApiRow, ApiSort } from "@/lib/public-api";
import { publicApiCache } from "@/lib/memo-cache";

const COLS =
  "full_name, owner, name, description, language, topics, license, sector, stars, forks, fetched_at, v1h, v24h, v7d, v1h_measured, v24h_measured, v7d_measured, momentum, early_score, early_prev, early_days, early_conf, flagged" as const;

const VALID = /^[A-Za-z0-9_.-]{1,100}$/;

/** One tracked repo, or null when it isn't tracked, is hidden by the malware rules, or the name is invalid. */
export function apiLoadRepo(owner: string, name: string) {
  return publicApiCache.get(`repo:${owner.toLowerCase()}/${name.toLowerCase()}`, () =>
    readRepo(owner, name),
  );
}

async function readRepo(owner: string, name: string) {
  if (!VALID.test(owner) || !VALID.test(name)) return null;
  const full = `${owner}/${name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data, error } = await publicDb()
    .from("repos")
    .select(COLS)
    .ilike("full_name", full)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || data.flagged) return null;
  const scan = await readScan(data.owner, data.name);
  return {
    row: data as ApiRow,
    adult: isAdult(data),
    qday: scan ? { score: scan.score, scanned_at: scan.scannedAt } : undefined,
  };
}

const ORDER: Record<ApiSort, string> = {
  momentum: "momentum",
  early: "early_score",
  stars: "stars",
};

/** The top of the radar, adult and hidden repos left out, like the Screener's default view. */
export function apiLoadSignals(opts: { limit: number; sort: ApiSort; sector: string | null }) {
  return publicApiCache.get(`signals:${opts.sort}:${opts.limit}:${opts.sector ?? ""}`, () =>
    readSignals(opts),
  );
}

async function readSignals(opts: { limit: number; sort: ApiSort; sector: string | null }) {
  let q = publicDb()
    .from("repos")
    .select(COLS)
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics)
    .gt("stars", 0);
  if (opts.sector) q = q.eq("sector", opts.sector);
  if (opts.sort === "early") q = q.not("early_score", "is", null).gte("early_days", 7);
  const { data, error } = await q
    .order(ORDER[opts.sort], { ascending: false, nullsFirst: false })
    .order("stars", { ascending: false })
    .limit(opts.limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as ApiRow[];
}
