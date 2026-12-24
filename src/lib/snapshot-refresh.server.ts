/**
 * Rebuilds the saved Status, Homepage, Builders and Builder graph answers in `page_snapshots`. Run by the
 * hourly tick after its job, so visitors read fresh saved rows instead of waiting on Sentry or
 * a full read of the repos table. Each part is independent: one failing never stops the others,
 * and a failed build never overwrites the last good row. Never throws.
 */
import { buildGraph, GRAPH_SNAPSHOT_KEY } from "./builders.server";
import { writeSnapshot } from "./page-snapshots.server";
import {
  authorsSnapshotKey,
  loadOverview,
  OVERVIEW_SNAPSHOT_KEY,
  readAllAuthorsPacked,
} from "./radar.functions";
import { buildStatus, STATUS_SNAPSHOT_KEY } from "./status.server";

export async function refreshSnapshots(): Promise<Record<string, "ok" | "failed">> {
  const parts: [string, () => Promise<unknown>][] = [
    [STATUS_SNAPSHOT_KEY, buildStatus],
    [OVERVIEW_SNAPSHOT_KEY, loadOverview],
    [authorsSnapshotKey(false), () => readAllAuthorsPacked(false)],
    [GRAPH_SNAPSHOT_KEY, buildGraph],
  ];
  const settled = await Promise.allSettled(
    parts.map(async ([key, build]) => writeSnapshot(key, await build())),
  );
  return Object.fromEntries(
    parts.map(([key], i) => [key, settled[i]?.status === "fulfilled" ? "ok" : "failed"]),
  );
}
