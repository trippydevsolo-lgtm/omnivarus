// Error reports to Sentry (project "omnivarus"). A small hand-written sender instead of the
// Sentry SDK: it adds nothing to page weight until an error happens, and it sends only what we
// choose. Never add user ids, emails, cookies, headers, request bodies, query strings, session
// replays or breadcrumbs. `infer_ip: "never"` tells Sentry not to store the sender's IP address.
// The DSN is a public, send-only key by design (it ships in every browser using Sentry).

const DSN =
  "https://f21ffdda043ca41027451461e47a8446@o4512633491226624.ingest.us.sentry.io/4512633504923648";
const PROD_HOSTS = new Set([
  "omnivarus.dev",
  "www.omnivarus.dev",
  "repo-radar-discovery.lovable.app",
]);
const MAX_PER_MINUTE = 10;

export type ReportContext = { runtime: "browser" | "server"; url?: string; where?: string };

type Frame = {
  function?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  in_app?: boolean;
};

function endpoint(dsn: string): string {
  const u = new URL(dsn);
  const projectId = u.pathname.replace(/^\//, "");
  return `${u.protocol}//${u.host}/api/${projectId}/envelope/?sentry_key=${u.username}&sentry_version=7`;
}
const ENDPOINT = endpoint(DSN);

const sent: number[] = [];
const seen = new Set<string>();
const pending = new Set<Promise<unknown>>();

/** Strips query strings, fragments, emails and token-like strings before anything leaves. */
export function scrub(text: string): string {
  return text
    .replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/g, "$1")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(
      /\b(gh[pousr]_[A-Za-z0-9]{20,}|sk_[A-Za-z0-9_]{16,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+)\b/g,
      "[token]",
    );
}

/** Parses Chrome/V8 ("at fn (file:1:2)") and Firefox/Safari ("fn@file:1:2") stack lines. */
export function parseStack(stack: string | undefined): Frame[] {
  if (!stack) return [];
  const frames: Frame[] = [];
  for (const line of stack.split("\n").slice(0, 50)) {
    const v8 = line.match(/^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/);
    const ff = !v8 && line.match(/^\s*(.*?)@(.+?):(\d+):(\d+)\s*$/);
    const m = v8 || ff;
    if (!m) continue;
    const filename = scrub(m[2] ?? "");
    frames.push({
      function: m[1] || "?",
      filename,
      lineno: Number(m[3] ?? 0),
      colno: Number(m[4] ?? 0),
      in_app: !/node_modules|chrome-extension:|moz-extension:|safari-extension:/.test(filename),
    });
  }
  return frames.reverse(); // Sentry wants the oldest frame first.
}

/** Noise that is not ours to fix: browser extensions, aborted requests, a known harmless warning. */
export function isNoise(error: unknown): boolean {
  const e = error as { name?: string; message?: string; stack?: string } | null;
  const text = `${e?.name ?? ""} ${e?.message ?? String(error)} ${e?.stack ?? ""}`;
  return (
    /AbortError|ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|safari-extension:/.test(
      text,
    ) || e?.name === "AbortError"
  );
}

function isProdUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return PROD_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

function hex(bytes: number): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function buildEvent(error: unknown, ctx: ReportContext) {
  const err = error instanceof Error ? error : null;
  const type = err?.name || (error instanceof Response ? "Response" : typeof error);
  const value = scrub(
    err?.message ??
      (error instanceof Response
        ? `status ${error.status}`
        : typeof error === "string"
          ? error
          : "Non-error thrown"),
  ).slice(0, 1000);
  const path = (() => {
    try {
      return ctx.url ? new URL(ctx.url).pathname : undefined;
    } catch {
      return undefined;
    }
  })();
  return {
    event_id: hex(16),
    timestamp: Date.now() / 1000,
    platform: "javascript",
    level: "error",
    environment: "production",
    sdk: { name: "omnivarus.reporter", version: "1.0.0", settings: { infer_ip: "never" } },
    tags: {
      runtime: ctx.runtime,
      ...(ctx.where ? { where: ctx.where } : {}),
      ...(path ? { path } : {}),
    },
    ...(path ? { request: { url: `https://omnivarus.dev${path}` } } : {}),
    exception: { values: [{ type, value, stacktrace: { frames: parseStack(err?.stack) } }] },
  };
}

export type CheckInStatus = "in_progress" | "ok" | "error";

export type MonitorConfig = {
  schedule: { type: "crontab"; value: string };
  checkin_margin: number;
  max_runtime: number;
  timezone: string;
  failure_issue_threshold: number;
  recovery_threshold: number;
};

export type CheckIn = {
  check_in_id: string;
  monitor_slug: string;
  status: CheckInStatus;
  duration?: number;
  environment?: string;
  monitor_config?: MonitorConfig;
};

/** A 32-character hex id, the same shape Sentry uses for check-in ids. */
export function newCheckInId(): string {
  return hex(16);
}

/**
 * Sends one cron check-in envelope. Never throws; a network or Sentry failure returns undefined
 * so a scheduled tick can keep running. Check-ins carry no visitor data.
 */
export function captureCheckIn(checkIn: CheckIn): Promise<unknown> | undefined {
  try {
    const event_id = hex(16);
    const body = `${JSON.stringify({ event_id, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "check_in" })}\n${JSON.stringify(checkIn)}\n`;
    const p = fetch(ENDPOINT, {
      method: "POST",
      body,
      headers: { "content-type": "text/plain;charset=UTF-8" },
      credentials: "omit",
    } as RequestInit).catch(() => undefined);
    pending.add(p);
    void p.finally(() => pending.delete(p));
    return p;
  } catch {
    return undefined;
  }
}

/** Sends one error report. Never throws; returns the send so a server can keep the request alive for it. */
export function reportError(error: unknown, ctx: ReportContext): Promise<unknown> | undefined {
  try {
    if (!isProdUrl(ctx.url) || isNoise(error)) return undefined;
    const now = Date.now();
    while (sent.length && now - (sent[0] ?? 0) > 60_000) sent.shift();
    if (sent.length >= MAX_PER_MINUTE) return undefined;
    const key = `${ctx.runtime}|${(error as Error)?.message ?? String(error)}`.slice(0, 300);
    if (seen.has(key)) return undefined;
    seen.add(key);
    if (seen.size > 200) seen.clear();
    sent.push(now);

    const event = buildEvent(error, ctx);
    const body = `${JSON.stringify({ event_id: event.event_id, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}\n`;
    const p = fetch(ENDPOINT, {
      method: "POST",
      body,
      headers: { "content-type": "text/plain;charset=UTF-8" },
      keepalive: ctx.runtime === "browser",
      credentials: "omit",
    } as RequestInit).catch(() => undefined);
    pending.add(p);
    void p.finally(() => pending.delete(p));
    return p;
  } catch {
    return undefined;
  }
}

/** Resolves when every report started so far has been sent (or failed). For a server's waitUntil. */
export function flushReports(): Promise<unknown> {
  return Promise.allSettled([...pending]);
}

let installed = false;
/** Browser only: report uncaught errors and unhandled promise rejections on this page. */
export function installBrowserReporting(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => {
    reportError(e.error ?? e.message, { runtime: "browser", url: location.href, where: "onerror" });
  });
  window.addEventListener("unhandledrejection", (e) => {
    reportError(e.reason, { runtime: "browser", url: location.href, where: "unhandledrejection" });
  });
}
