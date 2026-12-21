import { useSyncExternalStore } from "react";

// Signed-in visitor, set by the single auth listener in __root.tsx.
export type SessionUser = { id: string; email: string | null };

let current: SessionUser | null = null;
// False until the auth listener has answered once, so pages can tell "signed out" from "not known yet".
let ready = false;
const listeners = new Set<() => void>();

export function setSessionUser(user: SessionUser | null) {
  if (ready && current?.id === user?.id && current?.email === user?.email) return;
  ready = true;
  current = user;
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const useSessionUser = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

export const useSessionReady = () =>
  useSyncExternalStore(
    subscribe,
    () => ready,
    () => false,
  );
