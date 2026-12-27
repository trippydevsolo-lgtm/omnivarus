import { createFileRoute } from "@tanstack/react-router";

import { withNoStore } from "@/lib/http-cache";
import { verifySvix } from "@/lib/inbound-mail";
import { forwardReceived } from "@/lib/inbound-mail.server";

// Resend calls this when mail arrives at any @omnivarus.dev address. Signed with RESEND_WEBHOOK_SECRET.
export const Route = createFileRoute("/api/public/inbound-email")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["RESEND_WEBHOOK_SECRET"];
        if (!secret) return withNoStore(new Response("Not configured", { status: 503 }));
        const body = await request.text();
        if (body.length > 100_000) return withNoStore(new Response("Too large", { status: 413 }));
        const ok = await verifySvix(
          secret,
          {
            id: request.headers.get("svix-id"),
            timestamp: request.headers.get("svix-timestamp"),
            signature: request.headers.get("svix-signature"),
          },
          body,
          Math.floor(Date.now() / 1000),
        );
        if (!ok) return withNoStore(new Response("Unauthorized", { status: 401 }));
        let event: { type?: string; data?: { email_id?: string } };
        try {
          event = JSON.parse(body) as { type?: string; data?: { email_id?: string } };
        } catch {
          return withNoStore(new Response("Bad request", { status: 400 }));
        }
        if (event.type !== "email.received" || !event.data?.email_id) {
          return withNoStore(Response.json({ ok: true, ignored: true }));
        }
        const result = await forwardReceived(event.data.email_id);
        // A failure returns 500 so Resend retries the delivery later.
        return withNoStore(
          Response.json(
            { ok: result !== "failed", result },
            { status: result === "failed" ? 500 : 200 },
          ),
        );
      },
    },
  },
});
