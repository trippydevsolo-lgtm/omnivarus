import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HOURLY_CACHE_CONTROL, NO_STORE_CACHE_CONTROL } from "@/lib/http-cache";
import { builderCardSvg, moversCardSvg, sectorCardSvg, sectorsCardSvg } from "@/lib/og-card";

vi.mock("@/lib/og-image.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/og-image.server")>();
  return { ...actual, svgToPng: vi.fn(async () => new Uint8Array([137, 80, 78, 71])) };
});

const db = vi.hoisted(() => ({
  error: null as { message: string } | null,
  rows: [] as unknown[],
}));

vi.mock("@/lib/radar.server", () => {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "not", "or", "gt", "order", "limit", "ilike", "range"])
    q[m] = () => q;
  q["then"] = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve({ data: db.error ? null : db.rows, error: db.error }).then(resolve, reject);
  return { publicDb: () => ({ from: () => q }), withSparks: async (r: unknown[]) => r };
});

vi.mock("@/lib/movers.server", () => ({
  loadMovers: vi.fn(async () => {
    if (db.error) throw new Error("Movers unavailable");
    return {
      movers: [{ full_name: "acme/rocket", gain7d: 1234 }],
    };
  }),
}));

type Handler = (ctx: { request: Request; params?: Record<string, string> }) => Promise<Response>;
function handler(route: { options: unknown }): Handler {
  const fn = (route.options as { server: { handlers: Record<string, Handler> } }).server.handlers[
    "GET"
  ];
  if (!fn) throw new Error("missing GET");
  return fn;
}
const req = (p: string) => new Request(`https://omnivarus.dev${p}`);

beforeEach(() => {
  db.error = null;
  db.rows = [];
});

describe("new share pictures print only measured numbers", () => {
  it("Builder card says Warming up when nothing is measured", () => {
    const svg = builderCardSvg({
      login: "acme",
      repos: 1,
      stars: "12",
      topRepo: null,
      gained7: null,
    });
    expect(svg).toContain("ACME");
    expect(svg).toContain("1 repository on the radar");
    expect(svg).toContain("Warming up");
    expect(svg).not.toContain("NaN");
    const empty = builderCardSvg({
      login: "nobody",
      repos: 0,
      stars: "0",
      topRepo: null,
      gained7: null,
    });
    expect(empty).toContain("No listed repositories on the radar yet.");
  });

  it("Sector, Sectors and Movers cards escape names and never show NaN", () => {
    const sector = sectorCardSvg({
      sector: "AI & ML",
      count: 0,
      median: null,
      rising: null,
      loudest: null,
    });
    expect(sector).toContain("AI &amp; ML");
    expect(sector).toContain("Warming up");
    expect(sectorsCardSvg({ sectors: 25, repos: 0, top: [] })).toContain("Warming up");
    const movers = moversCardSvg({ top: [{ fullName: "<a>/b", gained: "+1.2k" }] });
    expect(movers).not.toContain("<a>");
    expect(movers).toContain("+1.2k");
    for (const s of [sector, movers]) expect(s).not.toContain("NaN");
  });
});

describe("new share picture routes", () => {
  it("draws a Builder card from stored readings and caches it hourly", async () => {
    db.rows = [
      {
        owner: "acme",
        name: "rocket",
        stars: 1000,
        momentum: 40,
        v1h_measured: false,
        v24h_measured: true,
        v7d: 25,
        v7d_measured: true,
      },
    ];
    const { Route } = await import("@/routes/api.public.og.author.$login");
    const res = await handler(Route)({
      request: req("/api/public/og/author/acme"),
      params: { login: "acme" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe(HOURLY_CACHE_CONTROL);
  });

  it("answers 503 and stores nothing when the read fails", async () => {
    db.error = { message: "down" };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const [path, params] of [
      ["@/routes/api.public.og.author.$login", { login: "acme" }],
      ["@/routes/api.public.og.sector.$name", { name: "Rust" }],
      ["@/routes/api.public.og.sectors", {}],
      ["@/routes/api.public.og.movers", {}],
    ] as const) {
      const { Route } = await import(/* @vite-ignore */ path);
      const res = await handler(Route)({ request: req("/x"), params });
      expect(res.status, path).toBe(503);
      expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
    }
    spy.mockRestore();
  });

  it("answers 404 for a sector that doesn't exist", async () => {
    const { Route } = await import("@/routes/api.public.og.sector.$name");
    const res = await handler(Route)({ request: req("/x"), params: { name: "NotASector" } });
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe(NO_STORE_CACHE_CONTROL);
  });
});

describe("dossier Share row", () => {
  it("offers Copy link and a plain Post on X link with the dossier URL", async () => {
    const { ShareRow, dossierShareText } = await import("@/components/share-row");
    const writeText = vi.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    const url = "https://omnivarus.dev/repo/acme/rocket";
    render(
      <ShareRow
        url={url}
        title="acme/rocket on Omnivarus"
        xText={dossierShareText("acme/rocket")}
      />,
    );
    const x = screen.getByRole("link", { name: "Post on X" });
    expect(x.getAttribute("href")).toContain(encodeURIComponent(url));
    expect(x.getAttribute("href")).toContain(encodeURIComponent("acme/rocket on Omnivarus"));
    fireEvent.click(screen.getByRole("button", { name: /Copy link/ }));
    await screen.findByText("Link copied");
    expect(writeText).toHaveBeenCalledWith(url);
  });
});
