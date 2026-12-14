import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session";

// Hybrid watchlist: kept on the device when signed out, in the visitor's account when signed in.
const KEY = "firstblip:watchlist";
const EVENT = "firstblip:watchlist";
const EMPTY: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: EMPTY };

export function readLocalWatchlist(): string[] {
  const raw = window.localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.list;
  let list = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) list = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    list = EMPTY;
  }
  cache = { raw, list };
  return list;
}

function writeLocal(list: string[]) {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

/** After sign-in: move the device's list into the account, then clear the device copy. */
export async function uploadLocalWatchlist(userId: string) {
  const local = readLocalWatchlist();
  if (local.length === 0) return;
  const { error } = await supabase
    .from("watchlist_items")
    .upsert(local.map((full_name) => ({ user_id: userId, full_name })), { ignoreDuplicates: true });
  if (!error) writeLocal([]);
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export const watchlistKey = (userId: string) => ["watchlist", userId] as const;

export function useWatchlist() {
  const user = useSessionUser();
  const queryClient = useQueryClient();
  const local = useSyncExternalStore(subscribe, readLocalWatchlist, () => EMPTY);
  const remote = useQuery({
    queryKey: watchlistKey(user?.id ?? "none"),
    enabled: user !== null,
    queryFn: async () => {
      const { data, error } = await supabase.from("watchlist_items").select("full_name").order("created_at");
      if (error) throw error;
      return data.map((r) => r.full_name);
    },
  });
  const list = user ? (remote.data ?? EMPTY) : local;

  /** Returns true when the repository was added, false when removed. */
  const toggle = useCallback(
    (fullName: string) => {
      if (!user) {
        const current = readLocalWatchlist();
        const has = current.includes(fullName);
        writeLocal(has ? current.filter((n) => n !== fullName) : [...current, fullName].slice(-60));
        return !has;
      }
      const key = watchlistKey(user.id);
      const current = queryClient.getQueryData<string[]>(key) ?? EMPTY;
      const has = current.includes(fullName);
      queryClient.setQueryData<string[]>(key, has ? current.filter((n) => n !== fullName) : [...current, fullName]);
      const request = has
        ? supabase.from("watchlist_items").delete().eq("user_id", user.id).eq("full_name", fullName)
        : supabase.from("watchlist_items").upsert({ user_id: user.id, full_name: fullName }, { ignoreDuplicates: true });
      void request.then(() => queryClient.invalidateQueries({ queryKey: key }));
      return !has;
    },
    [user, queryClient],
  );

  return { list, toggle, synced: user !== null, loading: user !== null && remote.isPending };
}
