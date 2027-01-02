import type { SignalLabel } from "./signal-labels";
import {
  getBuilders,
  getFollowTotals,
  getGraph,
  getMoves,
  getRisingHistory,
} from "./builders.functions";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { getMovers } from "./movers.functions";

import {
  getAuthor,
  getAuthorsPage,
  getCall,
  getCallBoard,
  getSweepFinds,
  getCalls,
  getOverview,
  getRepo,
  getReposByNames,
  getSector,
  listRepos,
  getSignalCounts,
  getSectorHeat,
  getSectorIntel,
  getSectorHistory,
  getSectorHistoryFor,
  getVoteActivity,
  searchOwners,
} from "./radar.functions";

/** Top watch and vote totals: which Screener vote sorts can change the order yet. */
export const voteActivityQuery = queryOptions({
  queryKey: ["radar", "vote-activity"],
  queryFn: () => getVoteActivity(),
  staleTime: 120_000,
});

export const overviewQuery = queryOptions({
  queryKey: ["radar", "overview"],
  queryFn: () => getOverview(),
  staleTime: 30_000,
});

/** Refetched every five minutes as a fallback; live pings refresh it when new readings land. */
export const signalCountsQuery = queryOptions({
  queryKey: ["radar", "signal-counts"],
  queryFn: () => getSignalCounts(),
  staleTime: 30_000,
  refetchInterval: 5 * 60_000,
});

export type ListParams = {
  q: string;
  sector: string;
  lang: string;
  sort: string;
  asc: boolean;
  page: number;
  size?: number;
  flagged?: boolean;
  adult?: boolean;
  /** Signal label filter: breakout, climbing, steady or cooling; empty for all. */
  label?: "" | SignalLabel;
};

export const listQuery = (p: ListParams) =>
  queryOptions({
    queryKey: ["radar", "list", p],
    queryFn: () => listRepos({ data: p }),
    staleTime: 30_000,
  });

export const repoQuery = (owner: string, name: string) =>
  queryOptions({
    queryKey: ["radar", "repo", owner.toLowerCase(), name.toLowerCase()],
    queryFn: () => getRepo({ data: { owner, name } }),
    staleTime: 60_000,
  });

export const namesQuery = (names: string[]) =>
  queryOptions({
    queryKey: ["radar", "names", names],
    queryFn: () => getReposByNames({ data: { names } }),
    staleTime: 30_000,
  });

export type RepoRow = Awaited<ReturnType<typeof listRepos>>["rows"][number];
/** A repo row as components accept it: the trend line is optional. */
export type RepoLike = Omit<RepoRow, "spark"> & { spark?: number[] };
export type RepoFull = NonNullable<Awaited<ReturnType<typeof getRepo>>>;

export const authorsQuery = (adult = false, page = 1, asc = false) =>
  queryOptions({
    queryKey: ["radar", "authors", adult, page, asc],
    queryFn: () => getAuthorsPage({ data: { adult, page, asc } }),
    staleTime: 60_000,
  });

export const sectorQuery = (name: string) =>
  queryOptions({
    queryKey: ["radar", "sector", name],
    queryFn: () => getSector({ data: { name } }),
    staleTime: 60_000,
  });

export const authorQuery = (login: string) =>
  queryOptions({
    queryKey: ["radar", "author", login.toLowerCase()],
    queryFn: () => getAuthor({ data: { login } }),
    staleTime: 60_000,
  });

export const callsQuery = queryOptions({
  queryKey: ["radar", "calls"],
  queryFn: () => getCalls(),
  staleTime: 60_000,
  // An open Calls tab picks up a new grade by itself (only while the tab is visible). The server
  // answer is at most 5 minutes old, so polling faster would show nothing new.
  refetchInterval: 2 * 60_000,
});

export const callBoardQuery = (input: {
  page: number;
  sector: string;
  q: string;
  view: "all" | "near" | "over";
}) =>
  queryOptions({
    queryKey: ["radar", "call-board", input],
    queryFn: () => getCallBoard({ data: input }),
    staleTime: 60_000,
  });

export const callQuery = (n: number) =>
  queryOptions({
    queryKey: ["radar", "call", n],
    queryFn: () => getCall({ data: { n } }),
    staleTime: 60_000,
  });

export const sweepFindsQuery = (page: number, oldest = false) =>
  queryOptions({
    queryKey: ["radar", "sweep-finds", page, oldest],
    queryFn: () => getSweepFinds({ data: { page, oldest } }),
    staleTime: 60_000,
  });

export const buildersQuery = queryOptions({
  queryKey: ["radar", "builders"],
  queryFn: () => getBuilders(),
  staleTime: 60_000,
});

export const movesQuery = (page: number, oldest: boolean) =>
  queryOptions({
    queryKey: ["radar", "builder-moves", page, oldest],
    queryFn: () => getMoves({ data: { page, oldest } }),
    staleTime: 60_000,
  });

export const risingHistoryQuery = (day: string | null) =>
  queryOptions({
    queryKey: ["radar", "rising-history", day],
    queryFn: () => getRisingHistory({ data: { day } }),
    staleTime: 60_000,
  });

export const graphQuery = queryOptions({
  queryKey: ["radar", "graph"],
  queryFn: () => getGraph(),
  staleTime: 5 * 60_000,
});

export const followersQuery = queryOptions({
  queryKey: ["radar", "followers"],
  queryFn: () => getFollowTotals(),
  staleTime: 60_000,
});

/** Read only when section 04 comes into view; the server keeps it for two minutes. */
export const sectorHeatQuery = queryOptions({
  queryKey: ["radar", "sector-heat"],
  queryFn: () => getSectorHeat(),
  staleTime: 120_000,
});

/** Sector Intelligence: one read shared by every Sectors view; the server keeps it for two minutes. */
export const sectorIntelQuery = queryOptions({
  queryKey: ["radar", "sector-intel"],
  queryFn: () => getSectorIntel(),
  staleTime: 120_000,
});

export const sectorHistoryQuery = queryOptions({
  queryKey: ["radar", "sector-history"],
  queryFn: () => getSectorHistory(),
  staleTime: 600_000,
});

/** One sector's history and its last week against the week before, for the sector page. */
export const sectorHistoryForQuery = (name: string) =>
  queryOptions({
    queryKey: ["radar", "sector-history", name],
    queryFn: () => getSectorHistoryFor({ data: { name } }),
    staleTime: 600_000,
  });

export const moversQuery = (o: {
  sector: string | null;
  sort: "gain" | "pct";
  asc: boolean;
  page: number;
}) =>
  queryOptions({
    queryKey: ["radar", "movers", o.sector ?? "all", o.sort, o.asc, o.page],
    queryFn: () => getMovers({ data: o }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

/** Builders whose login matches a search box's text. */
export const ownerSearchQuery = (q: string) =>
  queryOptions({
    queryKey: ["radar", "owners", q.toLowerCase()],
    queryFn: () => searchOwners({ data: { q } }),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
