import { describe, expect, it } from "vitest";

import { PAGE_CSP, withSecurityHeaders } from "@/lib/security-headers";

describe("security headers", () => {
  it("gives pages a policy that blocks framing by other sites", () => {
    const r = withSecurityHeaders(
      new Response("<p>hi</p>", { headers: { "content-type": "text/html; charset=utf-8" } }),
    );
    const csp = r.headers.get("content-security-policy") ?? "";
    expect(csp).toBe(PAGE_CSP);
    expect(csp).toContain("frame-ancestors 'self' https://lovable.dev");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*https:/);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("permissions-policy")).toContain("camera=()");
  });

  it("keeps a policy the route set itself, so the widget stays embeddable", () => {
    const own = "default-src 'none'; frame-ancestors *";
    const r = withSecurityHeaders(
      new Response("<p>w</p>", {
        headers: { "content-type": "text/html", "content-security-policy": own },
      }),
    );
    expect(r.headers.get("content-security-policy")).toBe(own);
  });

  it("leaves images and JSON without a page policy", () => {
    const r = withSecurityHeaders(
      new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } }),
    );
    expect(r.headers.get("content-security-policy")).toBeNull();
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("copies a response whose headers are locked", () => {
    const locked = Response.redirect("https://omnivarus.dev/", 302);
    const r = withSecurityHeaders(locked);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.status).toBe(302);
  });
});
