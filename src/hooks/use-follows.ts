import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/session";

// Followed builders, same hybrid as the watchlist: on the device when signed out, in the account when signed in.
const KEY = "firstblip:follows";
const EVENT = "firstblip:follows";
const EMPTY: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: EMPTY };

function readLocal(): string[] {
  const raw = window.localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.list;
  let list = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) list = parsed.filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9-]{1,39}$/.test(x));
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

/** After sign-in: move the device's follows into the account, then clear the device copy. */
export async function uploadLocalFollows(userId: string) {
  const local = readLocal();
  if (local.length === 0) return;
  const { error } = await supabase
    .from("followed_builders")
    .upsert(local.map((login) => ({ user_id: userId, login })), { ignoreDuplicates: true });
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

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function useFollows() {
  const user = useSessionUser();
  const queryClient = useQueryClient();
  const local = useSyncExternalStore(subscribe, readLocal, () => EMPTY);
  const key = ["follows", user?.id ?? "none"] as const;
  const remote = useQuery({
    queryKey: key,
    enabled: user !== null,
    queryFn: async () => {
      const { data, error } = await supabase.from("followed_builders").select("login").order("created_at");
      if (error) throw error;
      return data.map((r) => r.login);
    },
  });
  const list = user ? (remote.data ?? EMPTY) : local;

  /** Returns true when the builder was followed, false when unfollowed. */
  const toggle = useCallback(
    (login: string) => {
      if (!user) {
        const current = readLocal();
        const has = current.some((l) => same(l, login));
        writeLocal(has ? current.filter((l) => !same(l, login)) : [...current, login].slice(-60));
        return !has;
      }
      const k = ["follows", user.id] as const;
      const current = queryClient.getQueryData<string[]>(k) ?? EMPTY;
      const stored = current.find((l) => same(l, login));
      queryClient.setQueryData<string[]>(k, stored ? current.filter((l) => l !== stored) : [...current, login]);
      const request = stored
        ? supabase.from("followed_builders").delete().eq("user_id", user.id).eq("login", stored)
        : supabase.from("followed_builders").upsert({ user_id: user.id, login }, { ignoreDuplicates: true });
      void request.then(() => {
        void queryClient.invalidateQueries({ queryKey: k });
        void queryClient.invalidateQueries({ queryKey: ["radar", "followers"] });
      });
      return !stored;
    },
    [user, queryClient],
  );

  return { list, toggle, isFollowing: (login: string) => list.some((l) => same(l, login)), synced: user !== null, loading: user !== null && remote.isPending };
}
