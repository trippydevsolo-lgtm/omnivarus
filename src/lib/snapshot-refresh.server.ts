/**
 * Rebuilds the saved Status, Homepage, Builders, Builder graph, Calls, Call board, Movers and Sectors answers in `page_snapshots`. Run by the
 * hourly tick after its job, so visitors read fresh saved rows instead of waiting on Sentry or
 * a full read of the repos table. Each part is independent: one failing never stops the others,
 * and a failed build never overwrites the last good row. Never throws.
 */
import { buildGraph, GRAPH_SNAPSHOT_KEY } from "./builders.server";
import { writeSnapshot } from "./page-snapshots.server";
import {
  authorsSnapshotKey,
  loadList,
  loadOverview,
  loadVoteActivity,
  OVERVIEW_SNAPSHOT_KEY,
  readAllAuthorsPacked,
  SCREENER_DEFAULT_INPUT,
  screenerSnapshotKey,
  VOTE_ACTIVITY_SNAPSHOT_KEY,
} from "./radar.functions";
import { buildStatus, STATUS_SNAPSHOT_KEY } from "./status.server";
import { loadCallBoard, loadCalls } from "./early.server";
import { MOVER_SORTS } from "./movers";
import { buildMovers, moversSnapshotKey } from "./movers.server";
import {
  BOARD_DEFAULT_INPUT,
  BOARD_DEFAULT_SNAPSHOT_KEY,
  CALLS_SNAPSHOT_KEY,
  loadSectorHeat,
  loadSectorIntel,
  SECTOR_HEAT_SNAPSHOT_KEY,
  SECTOR_INTEL_SNAPSHOT_KEY,
} from "./radar.functions";

export async function refreshSnapshots(): Promise<Record<string, "ok" | "failed">> {
  const parts: [string, () => Promise<unknown>][] = [
    [STATUS_SNAPSHOT_KEY, buildStatus],
    [OVERVIEW_SNAPSHOT_KEY, loadOverview],
    [authorsSnapshotKey(false), () => readAllAuthorsPacked(false)],
    [GRAPH_SNAPSHOT_KEY, buildGraph],
    [CALLS_SNAPSHOT_KEY, loadCalls],
    [BOARD_DEFAULT_SNAPSHOT_KEY, () => loadCallBoard({ ...BOARD_DEFAULT_INPUT })],
    // The Sectors page's two reads of the whole catalogue (Table, Heat; Chart reads history).
    [SECTOR_HEAT_SNAPSHOT_KEY, loadSectorHeat],
    [SECTOR_INTEL_SNAPSHOT_KEY, loadSectorIntel],
    // The Screener's default first page and the vote totals it reads on every visit.
    [screenerSnapshotKey(SCREENER_DEFAULT_INPUT)!, () => loadList(SCREENER_DEFAULT_INPUT)],
    [VOTE_ACTIVITY_SNAPSHOT_KEY, loadVoteActivity],
    // Movers' first page in each order, so the default view and its re-sorts read saved rows.
    ...MOVER_SORTS.flatMap((sort) =>
      [false, true].map(
        (asc) =>
          [
            moversSnapshotKey(sort, asc),
            () => buildMovers({ sector: null, sort, asc, page: 1 }),
          ] as [string, () => Promise<unknown>],
      ),
    ),
  ];
  const settled = await Promise.allSettled(
    parts.map(async ([key, build]) => writeSnapshot(key, await build())),
  );
  return Object.fromEntries(
    parts.map(([key], i) => [key, settled[i]?.status === "fulfilled" ? "ok" : "failed"]),
  );
}
