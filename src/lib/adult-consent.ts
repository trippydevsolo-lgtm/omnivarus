// The 18+ notice: one click-through confirmation, kept in this browser only (key below, listed on
// the Cookies page). It is a warning, not age verification: Omnivarus never asks for or checks an
// age, and nothing is sent to the server.
import { useCallback, useSyncExternalStore } from "react";

export const ADULT_OK_KEY = "firstblip:adult-ok";
const EVENT = "firstblip:adult-ok";

function read(): boolean {
  try {
    return window.localStorage.getItem(ADULT_OK_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function setAdultOk(ok: boolean) {
  try {
    if (ok) window.localStorage.setItem(ADULT_OK_KEY, "1");
    else window.localStorage.removeItem(ADULT_OK_KEY);
  } catch {
    // Storage blocked: the notice simply shows again next time.
  }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Whether this browser confirmed 18+. `ready` is false on the server and during hydration, when
 * the answer can't be known yet, so callers draw the notice (the safe side) until then.
 */
export function useAdultOk() {
  const ok = useSyncExternalStore(subscribe, read, () => false);
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const confirm = useCallback(() => setAdultOk(true), []);
  return { ok, ready, confirm };
}
