// Stored readings for the Builder, Sector, Sectors and Movers share pictures. Reads only; never
// calls GitHub. A failed read throws, so the picture route answers 503 and nothing is cached.
import { ADULT_FILTER } from "./adult";
import type { BuilderCard, MoversCard, SectorCard, SectorsCard } from "./og-card";
import { loadMovers } from "./movers.server";
import { publicDb } from "./radar.server";
import { sectorHeat, type HeatInput } from "./sector-heat";
import { SECTOR_NAMES } from "./sectors";
import { fixed1, formatCompact, starsGained } from "./signals";

const NAME_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const PAGE = 1000;

/** A Builder's card, or null for a login with no listed repos (the route draws the plain card). */
export async function builderCardData(login: string): Promise<BuilderCard | null> {
  if (!NAME_RE.test(login)) return null;
  const { data, error } = await publicDb()
    .from("repos")
    .select("owner, name, stars, momentum, v1h_measured, v24h_measured, v7d, v7d_measured")
    .ilike("owner", escapeLike(login))
    .eq("flagged", false)
    .not("full_name", "imatch", ADULT_FILTER.name)
    .or(ADULT_FILTER.description)
    .not("topics", "ov", ADULT_FILTER.topics)
    .order("momentum", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return null;
  const measured7 = data.filter((r) => r.v7d_measured);
  // Momentum counts measured windows only, so the top repo needs a measured reading.
  const top = data.find((r) => r.v24h_measured || r.v7d_measured);
  return {
    login: data[0]!.owner,
    repos: data.length,
    stars: formatCompact(data.reduce((s, r) => s + r.stars, 0)),
    topRepo: top ? top.name : null,
    gained7:
      measured7.length > 0
        ? `+${formatCompact(measured7.reduce((s, r) => s + starsGained(r.stars, r.v7d), 0))}`
        : null,
  };
}

async function heatRows(sector: string | null): Promise<HeatInput[]> {
  const rows: HeatInput[] = [];
  for (let page = 0; page < 10; page++) {
    // Listed repos only: never flagged, never adult, as on every public list.
    let q = publicDb()
      .from("repos")
      .select("sector, owner, name, momentum, gain_24h, v24h_measured")
      .eq("flagged", false)
      .not("full_name", "imatch", ADULT_FILTER.name)
      .or(ADULT_FILTER.description)
      .not("topics", "ov", ADULT_FILTER.topics);
    if (sector) q = q.eq("sector", sector);
    const { data, error } = await q
      .order("id", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as HeatInput[]));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

/** A sector's card. The caller checks the name against SECTOR_NAMES first. */
export async function sectorCardData(sector: string): Promise<SectorCard> {
  const h = sectorHeat(await heatRows(sector), [sector])[0];
  if (!h) return { sector, count: 0, median: null, rising: null, loudest: null };
  return {
    sector,
    count: h.count,
    median: fixed1(h.median),
    rising: h.measured > 0 ? `${h.rising} of ${h.measured}` : null,
    loudest: h.loudest ? h.loudest.name : null,
  };
}

export async function sectorsCardData(): Promise<SectorsCard> {
  const rows = await heatRows(null);
  const heat = sectorHeat(rows, SECTOR_NAMES);
  return {
    sectors: SECTOR_NAMES.length,
    repos: heat.reduce((s, h) => s + h.count, 0),
    top: heat.slice(0, 3).map((h) => ({ sector: h.sector, median: fixed1(h.median) })),
  };
}

export async function moversCardData(): Promise<MoversCard> {
  const page = await loadMovers({ sector: null, sort: "gain", asc: false, page: 1 });
  return {
    top: page.movers
      .slice(0, 4)
      .map((m) => ({ fullName: m.full_name, gained: `+${formatCompact(m.gain7d)}` })),
  };
}
