import { queryOptions } from "@tanstack/react-query";

import { getBoard, getBoardTop, getRecentScans, getScan } from "./pq.functions";

export const scanQuery = (owner: string, name: string) =>
  queryOptions({
    queryKey: ["pq", "scan", owner.toLowerCase(), name.toLowerCase()],
    queryFn: () => getScan({ data: { owner, name } }),
    staleTime: 60_000,
  });

/** Prefix shared by every page of the latest-reports list, for invalidation. */
export const RECENT_SCANS_KEY = ["pq", "recent"] as const;

export const recentScansQuery = (page: number) =>
  queryOptions({
    queryKey: [...RECENT_SCANS_KEY, page],
    queryFn: () => getRecentScans({ data: { page } }),
    staleTime: 30_000,
  });

export const boardQuery = queryOptions({
  queryKey: ["pq", "board"],
  queryFn: () => getBoard(),
  staleTime: 60_000,
});

export const boardTopQuery = queryOptions({
  queryKey: ["pq", "board-top"],
  queryFn: () => getBoardTop(),
  staleTime: 120_000,
});
