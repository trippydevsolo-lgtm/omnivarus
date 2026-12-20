// Watchlist alerts for the header: how many watched repos changed signal label since the
// visitor last pressed Mark all seen. Worked out in the browser from the same snapshot as
// "Since your last visit"; nothing is stored or sent anywhere new.
import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import { useMemo, useSyncExternalStore } from "react";

import { useWatchlist } from "@/hooks/use-watchlist";
import { namesQuery } from "@/lib/radar.queries";
import {
  SNAPSHOT_EVENT,
  SNAPSHOT_KEY,
  alertsOf,
  diffSnapshot,
  parseSnapshot,
} from "@/lib/watchlist-diff";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SNAPSHOT_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SNAPSHOT_EVENT, cb);
  };
}

const readRaw = () => {
  try {
    return window.localStorage.getItem(SNAPSHOT_KEY);
  } catch {
    return null;
  }
};

/** Number of watchlist alerts on this device; 0 until there is a starting point to compare with. */
export function useWatchlistAlerts(): number {
  const hydrated = useHydrated();
  const { list, loading } = useWatchlist();
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const prev = useMemo(() => parseSnapshot(raw), [raw]);
  const sorted = useMemo(() => [...list].sort(), [list]);
  const { data } = useQuery({
    ...namesQuery(sorted),
    // Same cache as the Watchlist page; the header only needs it every few minutes.
    staleTime: 5 * 60_000,
    enabled: hydrated && !loading && sorted.length > 0 && prev !== null,
  });
  return useMemo(
    () => (prev && data ? alertsOf(diffSnapshot(prev, data)).length : 0),
    [prev, data],
  );
}
