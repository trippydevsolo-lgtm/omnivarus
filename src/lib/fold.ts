// Folding sections: which fold a link's #hash should open. Pure, so it is tested.

/** The window event that opens or closes every fold of one group ("Open all" buttons). */
export const FOLD_EVENT = "omnivarus:fold";

export type FoldEventDetail = { group: string; open: boolean };

/** The id a location hash points at, decoded, without the "#". Empty when there is none. */
export function hashId(hash: string): string {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** True when a fold must open for this hash: it is the fold's own id, or the target sits inside it. */
export function opensFor(target: string, foldId: string | undefined, containsTarget: boolean) {
  if (!target) return false;
  return target === foldId || containsTarget;
}
