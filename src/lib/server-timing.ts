/**
 * Server-Timing marks for the slow public pages, so a browser's network panel (or curl -I) shows
 * where a response spent its time: "mem" = this instance's cache, "shared" = the cache shared
 * by instances nearby (desc hit, miss or none), "db" = the read itself. Only names and
 * durations go out, never data. Outside a request (tests, background jobs) it does nothing.
 */
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

const marks = new WeakMap<Request, string[]>();

export function mark(name: string, ms: number, desc?: string): void {
  try {
    const req = getRequest();
    const list = marks.get(req) ?? [];
    const safe = desc ? `;desc="${desc.replace(/[^\w:. -]/g, "")}"` : "";
    list.push(`${name}${safe};dur=${Math.round(ms)}`);
    marks.set(req, list);
    setResponseHeader("Server-Timing", list.join(", "));
  } catch {
    // No request in scope.
  }
}

/** Run `fn` and record how long it took under `name`. */
export async function timed<T>(name: string, fn: () => Promise<T>, desc?: string): Promise<T> {
  const t = performance.now();
  try {
    return await fn();
  } finally {
    mark(name, performance.now() - t, desc);
  }
}
