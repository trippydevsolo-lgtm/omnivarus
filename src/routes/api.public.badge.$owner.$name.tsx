import { createFileRoute } from "@tanstack/react-router";

import { publicDb } from "@/lib/radar.server";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Public README badge. Reads stored telemetry only; never starts a GitHub lookup.
export const Route = createFileRoute("/api/public/badge/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const valid = /^[A-Za-z0-9_.-]{1,100}$/;
        let value = "not tracked";
        if (valid.test(params.owner) && valid.test(params.name)) {
          const full = `${params.owner}/${params.name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
          const { data } = await publicDb()
            .from("repos")
            .select("momentum")
            .ilike("full_name", full)
            .maybeSingle();
          if (data) value = `momentum ${data.momentum.toFixed(1)}`;
        }
        const left = 62;
        const right = Math.round(value.length * 6.6) + 16;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${left + right}" height="20" role="img" aria-label="FirstBlip: ${esc(value)}"><rect width="${left}" height="20" fill="#0b0f08"/><rect x="${left}" width="${right}" height="20" fill="#c5f82a"/><g font-family="Verdana,Geneva,sans-serif" font-size="11"><text x="8" y="14" fill="#c5f82a">FirstBlip</text><text x="${left + 8}" y="14" fill="#0b0f08">${esc(value)}</text></g></svg>`;
        return new Response(svg, {
          headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=300" },
        });
      },
    },
  },
});
