/**
 * Security headers for every response the server sends.
 *
 * Pages (text/html) get a Content Security Policy. It is deliberately honest about its limits:
 * the framework streams small inline scripts to hydrate the page, so scripts allow 'unsafe-inline'
 * from our own origin and nowhere else; no outside script host is allowed. What it does lock down:
 * - frame-ancestors: no other site can load our pages in a frame (clickjacking). The Lovable
 *   editor preview is the one exception, so building keeps working.
 * - object-src, base-uri: no plugins, no rewriting where relative links point.
 * - connect-src: the browser only talks to us, our database host and our error reporting.
 * A response that already sets its own policy (the embeddable widget, which must be framable)
 * keeps it. Non-page responses (images, JSON, badges) only get nosniff and the referrer rule.
 */

const FRAME_ANCESTORS = "'self' https://lovable.dev https://*.lovable.dev https://*.lovable.app";

export const PAGE_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.lovable.cloud wss://*.lovable.cloud https://*.supabase.co wss://*.supabase.co https://*.ingest.us.sentry.io",
  "frame-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  `frame-ancestors ${FRAME_ANCESTORS}`,
  "upgrade-insecure-requests",
].join("; ");

const ALWAYS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

const PAGES: Record<string, string> = {
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};

function apply(headers: Headers): void {
  for (const [k, v] of Object.entries(ALWAYS)) if (!headers.has(k)) headers.set(k, v);
  if (!(headers.get("content-type") ?? "").includes("text/html")) return;
  for (const [k, v] of Object.entries(PAGES)) if (!headers.has(k)) headers.set(k, v);
  if (!headers.has("content-security-policy")) headers.set("content-security-policy", PAGE_CSP);
}

export function withSecurityHeaders(response: Response): Response {
  try {
    apply(response.headers);
    return response;
  } catch {
    // Some responses come with locked headers: copy once and set them on the copy.
    const copy = new Response(response.body, response);
    apply(copy.headers);
    return copy;
  }
}
