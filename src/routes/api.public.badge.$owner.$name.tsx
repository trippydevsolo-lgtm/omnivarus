import { createFileRoute } from "@tanstack/react-router";

import { publicDb } from "@/lib/radar.server";
import { hasGrowthEvidence } from "@/lib/signals";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Public README badge. Reads stored telemetry only; never starts a GitHub lookup.
export const Route = createFileRoute("/api/public/badge/$owner/$name")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const flat = new URL(request.url).searchParams.get("style") === "flat";
        const valid = /^[A-Za-z0-9_.-]{1,100}$/;
        let value = "not tracked";
        if (valid.test(params.owner) && valid.test(params.name)) {
          const full = `${params.owner}/${params.name}`.replace(/[\\%_]/g, (c) => `\\${c}`);
          const { data } = await publicDb()
            .from("repos")
            .select("momentum, stars, v1h_measured, v24h_measured, v7d_measured")
            .ilike("full_name", full)
            .maybeSingle();
          if (data)
            value = hasGrowthEvidence(data) ? `momentum ${data.momentum.toFixed(1)}` : "warming up";
        }
        const left = 62;
        const right = Math.round(value.length * 6.6) + 16;
        const label = `aria-label="FirstBlip: ${esc(value)}"`;
        // Two looks: the dark terminal badge, and a flat one that sits beside Shields.io badges.
        const svg = flat
          ? `<svg xmlns="http://www.w3.org/2000/svg" width="${left + right}" height="20" role="img" ${label}><clipPath id="r"><rect width="${left + right}" height="20" rx="3"/></clipPath><g clip-path="url(#r)"><rect width="${left}" height="20" fill="#555"/><rect x="${left}" width="${right}" height="20" fill="#4c1"/></g><g font-family="Verdana,Geneva,sans-serif" font-size="11" fill="#fff"><text x="8" y="14">FirstBlip</text><text x="${left + 8}" y="14">${esc(value)}</text></g></svg>`
          : `<svg xmlns="http://www.w3.org/2000/svg" width="${left + right}" height="20" role="img" ${label}><rect width="${left}" height="20" fill="#000000"/><rect x="${left}" width="${right}" height="20" fill="#3df58a"/><g font-family="Verdana,Geneva,sans-serif" font-size="11"><text x="8" y="14" fill="#3df58a">FirstBlip</text><text x="${left + 8}" y="14" fill="#000000">${esc(value)}</text></g></svg>`;
        return new Response(svg, {
          headers: {
            "content-type": "image/svg+xml; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});
