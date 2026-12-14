import { queryOptions } from "@tanstack/react-query";

import { getBoard, getRecentScans, getScan } from "./pq.functions";

export const scanQuery = (owner: string, name: string) =>
  queryOptions({
    queryKey: ["pq", "scan", owner.toLowerCase(), name.toLowerCase()],
    queryFn: () => getScan({ data: { owner, name } }),
    staleTime: 60_000,
  });

export const recentScansQuery = queryOptions({
  queryKey: ["pq", "recent"],
  queryFn: () => getRecentScans(),
  staleTime: 30_000,
});

export const boardQuery = queryOptions({
  queryKey: ["pq", "board"],
  queryFn: () => getBoard(),
  staleTime: 60_000,
});
