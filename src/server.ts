import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { withSecurityHeaders } from "./lib/security-headers";
import { flushReports, reportError } from "./lib/sentry";
import { answerTickQuickly, TICK_PATH } from "./lib/tick-answer";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(
  response: Response,
  url: string,
): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  const error = consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`);
  console.error(error);
  reportError(error, { runtime: "server", url, where: "ssr" });
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
// Pages render in the language saved in the omv_lang cookie, so no shared cache may serve one
// visitor's language to another.
function varyHtmlOnCookie(response: Response): Response {
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;
  try {
    response.headers.append("vary", "Cookie");
    return response;
  } catch {
    const copy = new Response(response.body, response);
    copy.headers.append("vary", "Cookie");
    return copy;
  }
}

type Ctx = { waitUntil?: (p: Promise<unknown>) => void } | undefined;

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      if (request.method === "POST" && new URL(request.url).pathname === TICK_PATH) {
        const waitUntil = (ctx as Ctx)?.waitUntil?.bind(ctx);
        return withSecurityHeaders(await answerTickQuickly(handle(request, env, ctx), waitUntil));
      }
      return withSecurityHeaders(await handle(request, env, ctx));
    } finally {
      // Error reports finish after the response is sent, without delaying it.
      (ctx as { waitUntil?: (p: Promise<unknown>) => void } | undefined)?.waitUntil?.(
        flushReports(),
      );
    }
  },
};

async function handle(request: Request, env: unknown, ctx: unknown): Promise<Response> {
  try {
    const handler = await getServerEntry();
    const response = await handler.fetch(request, env, ctx);
    return varyHtmlOnCookie(await normalizeCatastrophicSsrResponse(response, request.url));
  } catch (error) {
    console.error(error);
    reportError(error, { runtime: "server", url: request.url, where: "fetch" });
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
}
