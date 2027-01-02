import { RouteError } from "@/components/route-states";
import { previewText } from "@/lib/feeds";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";

import { Breadcrumbs, PageHeader, Panel, StateBox, T } from "@/components/kit";
import { GRAPH_H, GRAPH_W, graphPositions } from "@/lib/builders";
import type { getGraph } from "@/lib/builders.functions";
import { graphQuery } from "@/lib/radar.queries";
import { cn } from "@/lib/utils";

import { msg, useT, useNum } from "@/i18n";
export const Route = createFileRoute("/graph")({
  loader: ({ context }) => context.queryClient.ensureQueryData(graphQuery),
  head: () => ({
    meta: [
      { title: "Builder graph — Omnivarus" },
      {
        name: "description",
        content:
          "Who builds with whom: a searchable, zoomable map of open-source builders and the repositories they share, with AI co-author tags and bots left out.",
      },
      { property: "og:title", content: previewText("Builder graph — Omnivarus") },
      {
        property: "og:description",
        content: previewText(
          "An interactive map of builders and the repositories that share them.",
        ),
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GraphPage,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The builder graph could not load. Try again shortly.")}
    </RouteError>
  ),
  notFoundComponent: () => null,
});

const W = GRAPH_W;
const H = GRAPH_H;
/** Zoom limits for the drawing. */
const MIN_K = 1;
const MAX_K = 6;
/** Builders whose name is always drawn; the rest show when lit, selected or zoomed in. */
const LABELLED = 12;

type View = { x: number; y: number; k: number };
const HOME: View = { x: 0, y: 0, k: 1 };

/** Keeps the zoomed drawing inside its frame. */
function clampView(v: View): View {
  const k = Math.min(MAX_K, Math.max(MIN_K, v.k));
  const x = Math.min(0, Math.max(W - W * k, v.x));
  const y = Math.min(0, Math.max(H - H * k, v.y));
  return { x, y, k };
}

/** Zooms by `f` around a point given in drawing units. */
function zoomAt(v: View, f: number, px: number, py: number): View {
  const k = Math.min(MAX_K, Math.max(MIN_K, v.k * f));
  const r = k / v.k;
  return clampView({ k, x: px - (px - v.x) * r, y: py - (py - v.y) * r });
}

/** Centres the view on a node at a comfortable zoom. */
function centreOn(p: { x: number; y: number }, k = 2.4): View {
  return clampView({ k, x: W / 2 - p.x * k, y: H / 2 - p.y * k });
}

/** Repo square half-size from its stars: 4 for a small repo, up to 9 for 100k+. */
const repoSize = (stars: number) =>
  4 + Math.min(5, Math.max(0, Math.log10(Math.max(stars, 1)) - 1));

function GraphPage() {
  const { data } = useSuspenseQuery({ ...graphQuery, initialData: Route.useLoaderData() });
  return <GraphView data={data} />;
}

export type GraphData = Awaited<ReturnType<typeof getGraph>>;

/** The graph page body for one graph answer. Exported for tests. */
export function GraphView({ data }: { data: GraphData }) {
  const num = useNum();
  const tr = useT();
  const [hovered, setHovered] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [sector, setSector] = useState<string>("");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>(HOME);
  const [notFound, setNotFound] = useState(false);
  const [allShared, setAllShared] = useState(false);
  const [allBuilders, setAllBuilders] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const pinch = useRef<Map<number, { x: number; y: number }>>(new Map());

  const model = useMemo(() => {
    const links = data.links.map((l) => [`b:${l.login}`, `r:${l.repo_id}`] as [string, string]);
    const near = new Map<string, Set<string>>();
    for (const [a, b] of links) {
      near.set(a, (near.get(a) ?? new Set([a])).add(b));
      near.set(b, (near.get(b) ?? new Set([b])).add(a));
    }
    const repoById = new Map(data.repos.map((r) => [r.id, r]));
    const byBuilder = data.builders.map((b) => ({
      ...b,
      list: data.links
        .filter((l) => l.login === b.login)
        .flatMap((l) => repoById.get(l.repo_id) ?? []),
    }));
    const people = new Map<number, string[]>();
    for (const l of data.links) people.set(l.repo_id, [...(people.get(l.repo_id) ?? []), l.login]);
    const shared = data.repos
      .map((r) => ({ repo: r, people: people.get(r.id) ?? [] }))
      .filter((s) => s.people.length >= 2)
      .sort((a, b) => b.people.length - a.people.length);
    const sectors = [...new Set(data.repos.map((r) => r.sector).filter(Boolean))].sort();
    const labelled = new Set(data.builders.slice(0, LABELLED).map((b) => `b:${b.login}`));
    // Positions come from the server; work them out here only if an older answer lacks them.
    const given = data.pos && Object.keys(data.pos).length > 0 ? data.pos : graphPositions(data);
    const pos = new Map(Object.entries(given).map(([id, [x, y]]) => [id, { x, y }]));
    return { pos, links, near, byBuilder, shared, sectors, labelled, repoById, people };
  }, [data]);

  // With a sector picked, only its repos and the builders who commit to them stay on the map.
  const visible = useMemo(() => {
    if (!sector) return null;
    const ids = new Set<string>();
    for (const l of data.links) {
      const r = model.repoById.get(l.repo_id);
      if (r?.sector === sector) {
        ids.add(`r:${r.id}`);
        ids.add(`b:${l.login}`);
      }
    }
    return ids;
  }, [sector, data.links, model.repoById]);
  const shows = (id: string) => !visible || visible.has(id);

  const active = picked ?? hovered;
  const lit = active ? (model.near.get(active) ?? new Set([active])) : null;
  const dim = (id: string) => (lit && !lit.has(id) ? "opacity-20" : "opacity-100");
  const hover = (id: string) => ({
    onMouseEnter: () => setHovered(id),
    onMouseLeave: () => setHovered(null),
    onFocus: () => setHovered(id),
    onBlur: () => setHovered(null),
  });
  const pick = (id: string) => {
    if (drag.current?.moved) return;
    setPicked((cur) => (cur === id ? null : id));
  };
  const nodeKeys = (id: string) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setPicked((cur) => (cur === id ? null : id));
    }
  };

  // Screen pixels to drawing units, for zooming around the pointer.
  const toDrawing = (cx: number, cy: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return { x: W / 2, y: H / 2, s: 1 };
    const s = W / box.width;
    return { x: (cx - box.left) * s, y: (cy - box.top) * (H / box.height), s };
  };

  // Wheel zoom only with Ctrl/⌘ or a trackpad pinch, so scrolling the page still scrolls the page.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const p = toDrawing(e.clientX, e.clientY);
      setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.01), p.x, p.y));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const onPointerDown = (e: React.PointerEvent) => {
    pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current.size === 1)
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const pts = pinch.current;
    if (!pts.has(e.pointerId)) return;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const before = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [c, d] = [...pts.values()];
      const after = Math.hypot(c!.x - d!.x, c!.y - d!.y);
      const mid = toDrawing((c!.x + d!.x) / 2, (c!.y + d!.y) / 2);
      if (before > 0) setView((v) => zoomAt(v, after / before, mid.x, mid.y));
      if (drag.current) drag.current.moved = true;
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    d.moved = true;
    const s = toDrawing(0, 0).s;
    setView((v) => clampView({ ...v, x: v.x + dx * s, y: v.y + dy * s }));
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pinch.current.delete(e.pointerId);
    // Let the click that ends a drag see `moved`, then forget the drag.
    setTimeout(() => {
      if (pinch.current.size === 0) drag.current = null;
    }, 0);
  };

  const zoomBy = (f: number) => setView((v) => zoomAt(v, f, W / 2, H / 2));

  const find = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;
    const b =
      data.builders.find((x) => x.login.toLowerCase() === q) ??
      data.builders.find((x) => x.login.toLowerCase().includes(q));
    const r = b
      ? null
      : (data.repos.find((x) => x.full_name.toLowerCase() === q || x.name.toLowerCase() === q) ??
        data.repos.find((x) => x.full_name.toLowerCase().includes(q)));
    const id = b ? `b:${b.login}` : r ? `r:${r.id}` : null;
    const p = id ? model.pos.get(id) : undefined;
    if (!id || !p) {
      setNotFound(true);
      return;
    }
    setNotFound(false);
    if (!shows(id)) setSector("");
    setPicked(id);
    setView(centreOn(p));
  };

  const pickedBuilder = picked?.startsWith("b:")
    ? model.byBuilder.find((b) => `b:${b.login}` === picked)
    : undefined;
  const pickedRepo = picked?.startsWith("r:")
    ? model.repoById.get(Number(picked.slice(2)))
    : undefined;
  const listBuilders = visible
    ? model.byBuilder.filter((b) => visible.has(`b:${b.login}`))
    : model.byBuilder;
  const listShared = visible ? model.shared.filter((s) => s.repo.sector === sector) : model.shared;
  const leftOut = data.left_out ?? [];

  const control =
    "inline-flex min-h-11 min-w-11 items-center justify-center border border-border bg-background px-3 font-mono text-sm hover:border-signal hover:text-signal md:min-h-9 md:min-w-9";

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <Link to="/authors">{tr("Builders")}</Link>
            <span>{tr("Graph")}</span>
          </Breadcrumbs>
        }
        label={tr("Who builds with whom")}
        title={tr("Builder graph")}
        intro={tr(
          "Circles are builders, squares are repositories, and a line means that builder committed there in the last 90 days. Tap or click a node to see its connections, search for a builder or repo, pick a sector, and zoom in to read the crowded middle.",
        )}
      />

      {data.builders.length === 0 ? (
        <StateBox kind="warming" className="mt-10">
          {tr(
            "Warming up. The graph fills in as Omnivarus reads each tracked repo's recent commits, a few repos every hour.",
          )}
        </StateBox>
      ) : (
        <>
          <div className={cn(T.bar, "mt-10 lg:items-end")}>
            <form onSubmit={find} className="flex min-w-0 flex-1 basis-64 gap-2" role="search">
              <label className="min-w-0 flex-1">
                <span className="label-mono mb-1 block text-muted-foreground">
                  {tr("Find a builder or repo")}
                </span>
                <input
                  type="search"
                  name="graph-q"
                  list="graph-names"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setNotFound(false);
                  }}
                  placeholder={tr("login or owner/name")}
                  className="field min-h-11 w-full px-3 font-mono text-sm md:min-h-9"
                />
                <datalist id="graph-names">
                  {data.builders.map((b) => (
                    <option key={b.login} value={b.login} />
                  ))}
                  {data.repos.map((r) => (
                    <option key={r.id} value={r.full_name} />
                  ))}
                </datalist>
              </label>
              <button type="submit" className={cn(control, "self-end")}>
                {tr("Find")}
              </button>
            </form>
            <label className="lg:basis-48">
              <span className="label-mono mb-1 block text-muted-foreground">{tr("Sector")}</span>
              <select
                value={sector}
                onChange={(e) => {
                  setSector(e.target.value);
                  setPicked(null);
                }}
                className="field min-h-11 w-full px-3 text-sm md:min-h-9"
              >
                <option value="">{tr("All sectors")}</option>
                {model.sectors.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2" role="group" aria-label={tr("Zoom")}>
              <button
                type="button"
                className={control}
                onClick={() => zoomBy(1.5)}
                aria-label={tr("Zoom in")}
              >
                +
              </button>
              <button
                type="button"
                className={control}
                onClick={() => zoomBy(1 / 1.5)}
                aria-label={tr("Zoom out")}
              >
                −
              </button>
              <button
                type="button"
                className={control}
                onClick={() => {
                  setView(HOME);
                  setPicked(null);
                }}
              >
                {tr("Reset")}
              </button>
            </div>
          </div>
          {notFound ? (
            <p className="mt-2 text-sm text-muted-foreground" role="status">
              {tr(
                "Not on this map. The graph shows the {count} most connected builders; try the Builders page for everyone.",
                {
                  count: data.builders.length,
                },
              )}
            </p>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="card relative overflow-hidden">
              <span className="card-tab">
                {tr("{builders} builders · {repos} repos", {
                  builders: data.builders.length,
                  repos: data.repos.length,
                })}
              </span>
              <svg
                ref={svgRef}
                viewBox={`0 0 ${W} ${H}`}
                className="block h-auto w-full cursor-grab touch-none select-none active:cursor-grabbing"
                role="group"
                aria-label={tr("{builders} builders and {repos} repositories", {
                  builders: data.builders.length,
                  repos: data.repos.length,
                })}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                <rect
                  width={W}
                  height={H}
                  fill="transparent"
                  onClick={() => {
                    if (!drag.current?.moved) setPicked(null);
                  }}
                />
                <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
                  {model.links.map(([a, b]) => {
                    const p = model.pos.get(a);
                    const q = model.pos.get(b);
                    if (!p || !q || !shows(a) || !shows(b)) return null;
                    const on = active !== null && (a === active || b === active);
                    return (
                      <line
                        key={`${a}|${b}`}
                        x1={p.x}
                        y1={p.y}
                        x2={q.x}
                        y2={q.y}
                        className={cn(
                          "pointer-events-none transition-opacity",
                          on ? "stroke-signal" : "stroke-border",
                          lit && !on ? "opacity-20" : "opacity-100",
                        )}
                        strokeWidth={(on ? 1.5 : 1) / view.k}
                      />
                    );
                  })}
                  {data.repos.map((r) => {
                    const id = `r:${r.id}`;
                    const p = model.pos.get(id);
                    if (!p || !shows(id)) return null;
                    const half = repoSize(r.stars);
                    const hit = Math.max(half, 20 / view.k);
                    return (
                      <g
                        key={id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={picked === id}
                        aria-label={tr("Repository {fullName}, {stars} stars", {
                          fullName: r.full_name,
                          stars: num(r.stars),
                        })}
                        className={cn(
                          "cursor-pointer outline-none transition-opacity focus-visible:[&>rect:nth-child(2)]:stroke-signal",
                          dim(id),
                        )}
                        onClick={() => pick(id)}
                        onKeyDown={nodeKeys(id)}
                        {...hover(id)}
                      >
                        <rect
                          x={p.x - hit}
                          y={p.y - hit}
                          width={hit * 2}
                          height={hit * 2}
                          fill="transparent"
                        />
                        <rect
                          x={p.x - half}
                          y={p.y - half}
                          width={half * 2}
                          height={half * 2}
                          className={
                            picked === id ? "fill-ice stroke-ice" : "fill-background stroke-ice"
                          }
                          strokeWidth={1.5 / Math.sqrt(view.k)}
                        />
                        {lit?.has(id) || view.k >= 2.5 ? (
                          <text
                            x={p.x + half + 4}
                            y={p.y + 4 / view.k}
                            fontSize={11 / view.k}
                            className="pointer-events-none fill-muted-foreground font-mono"
                          >
                            {r.name}
                          </text>
                        ) : null}
                      </g>
                    );
                  })}
                  {data.builders.map((b) => {
                    const id = `b:${b.login}`;
                    const p = model.pos.get(id);
                    if (!p || !shows(id)) return null;
                    const radius = 5 + Math.min(b.repos, 6) * 1.5;
                    const ownerOnly = b.commits === 0;
                    const label = model.labelled.has(id) || lit?.has(id) || view.k >= 1.8;
                    return (
                      <g
                        key={id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={picked === id}
                        aria-label={
                          b.repos === 1
                            ? tr("Builder {login}, 1 repository", { login: b.login })
                            : tr("Builder {login}, {count} repositories", {
                                login: b.login,
                                count: b.repos,
                              })
                        }
                        className={cn("cursor-pointer outline-none transition-opacity", dim(id))}
                        onClick={() => pick(id)}
                        onKeyDown={nodeKeys(id)}
                        {...hover(id)}
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={Math.max(radius, 22 / view.k)}
                          fill="transparent"
                        />
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={radius}
                          className={ownerOnly ? "fill-background stroke-signal" : "fill-signal"}
                          strokeWidth={ownerOnly ? 2 / Math.sqrt(view.k) : 0}
                        />
                        {picked === id ? (
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={radius + 4}
                            fill="none"
                            className="stroke-foreground"
                            strokeWidth={1.5 / view.k}
                          />
                        ) : null}
                        {label ? (
                          <text
                            x={p.x}
                            y={p.y - radius - 5 / view.k}
                            textAnchor="middle"
                            fontSize={11 / view.k}
                            className="pointer-events-none fill-foreground font-mono"
                          >
                            {b.login}
                          </text>
                        ) : null}
                      </g>
                    );
                  })}
                </g>
              </svg>
              <p className="label-mono pointer-events-none absolute bottom-2 start-2 hidden text-muted-foreground sm:block">
                {tr("Drag to move · Ctrl + scroll or pinch to zoom")}
              </p>
              <p className="label-mono border-t border-border px-3 py-2 text-muted-foreground sm:hidden">
                {tr("Pinch to zoom · drag to move · tap a node")}
              </p>
            </div>

            <aside
              className="card min-w-0 self-start p-4 pt-0 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]"
              aria-live="polite"
              aria-label={tr("Selected node")}
            >
              <span className="card-tab -ms-4 mb-3">{tr("Selected")}</span>
              {pickedBuilder ? (
                <div>
                  <p className="label-mono text-muted-foreground">{tr("Builder")}</p>
                  <h2 className="mt-1 break-all font-mono text-lg">{pickedBuilder.login}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {tr("{repos} tracked repos · {commits} commits in 90 days", {
                      repos: pickedBuilder.repos,
                      commits: num(pickedBuilder.commits),
                    })}
                    {pickedBuilder.followers !== null
                      ? ` · ${tr("{followers} GitHub followers", { followers: num(pickedBuilder.followers) })}`
                      : ""}
                  </p>
                  {pickedBuilder.commits === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {tr(
                        "Owner account: it owns these repos, but none of the commits we read were made by it.",
                      )}
                    </p>
                  ) : null}
                  <Link
                    to="/author/$login"
                    params={{ login: pickedBuilder.login }}
                    className="btn-ghost mt-3 inline-flex min-h-11 items-center md:min-h-9"
                  >
                    {tr("Open builder page")}
                  </Link>
                  <Chips
                    items={pickedBuilder.list.map((r) => ({
                      key: String(r.id),
                      label: r.full_name,
                      link: { to: "/repo/$owner/$name", params: { owner: r.owner, name: r.name } },
                    }))}
                  />
                </div>
              ) : pickedRepo ? (
                <div>
                  <p className="label-mono text-muted-foreground">{tr("Repository")}</p>
                  <h2 className="mt-1 break-all font-mono text-lg">{pickedRepo.full_name}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {pickedRepo.sector} · {num(pickedRepo.stars)} ★
                  </p>
                  <Link
                    to="/repo/$owner/$name"
                    params={{ owner: pickedRepo.owner, name: pickedRepo.name }}
                    className="btn-ghost mt-3 inline-flex min-h-11 items-center md:min-h-9"
                  >
                    {tr("Open dossier")}
                  </Link>
                  <Chips
                    items={(model.people.get(pickedRepo.id) ?? []).map((login) => ({
                      key: login,
                      label: login,
                      link: { to: "/author/$login", params: { login } },
                    }))}
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {tr(
                    "Tap or click a circle or square to see who and what it connects to. Tap it again, or the empty space, to clear.",
                  )}
                </p>
              )}
            </aside>
          </div>

          <div className="label-mono mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-signal" aria-hidden="true" />{" "}
              {tr("Builder (bigger = more repos)")}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 rounded-full border-2 border-signal" aria-hidden="true" />{" "}
              {tr("Owner account, no commits read")}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-2.5 border border-ice" aria-hidden="true" />{" "}
              {tr("Repository (bigger = more stars)")}
            </span>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            {tr(
              "Showing the {length} most connected builders across {repos} repos Omnivarus has read so far.",
              {
                length: data.builders.length,
                repos: data.repos.length,
              },
            )}{" "}
            {leftOut.length > 0
              ? tr(
                  "Left out {count} AI co-author tags and bot accounts ({names}): they show up in commit data but aren't people building the repo.",
                  {
                    count: leftOut.length,
                    names: leftOut.slice(0, 3).join(", "),
                  },
                )
              : null}
          </p>

          <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <Panel
              level={2}
              title={tr("Repos that share builders")}
              info="sharedBuilders"
              note={tr("Two or more of the builders above committed to each of these.")}
            >
              {listShared.length === 0 ? (
                <StateBox kind="warming">
                  {tr("No shared builders found yet. More appear as more repos are read.")}
                </StateBox>
              ) : (
                <ul className="card">
                  {(allShared ? listShared : listShared.slice(0, TOP)).map((s) => (
                    <li
                      key={s.repo.id}
                      className="row-tap border-b border-border p-3 last:border-b-0 hover:bg-foreground/5"
                    >
                      <Link
                        to="/repo/$owner/$name"
                        params={{ owner: s.repo.owner, name: s.repo.name }}
                        className="row-link block break-words py-1 font-mono text-sm hover:text-signal"
                      >
                        {s.repo.full_name}
                      </Link>
                      <div className="row-above">
                        <Chips
                          items={s.people.map((login) => ({
                            key: login,
                            label: login,
                            link: { to: "/author/$login", params: { login } },
                          }))}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <ShowAll
                total={listShared.length}
                open={allShared}
                onToggle={() => setAllShared((v) => !v)}
                what="repos"
              />
            </Panel>
            <Panel
              level={2}
              title={tr("Builders and where they commit")}
              note={tr("The same connections as a list, for phones and screen readers.")}
            >
              <ul className="card">
                {(allBuilders ? listBuilders : listBuilders.slice(0, TOP)).map((b) => (
                  <li key={b.login} className="border-b border-border p-3 last:border-b-0">
                    <Link
                      to="/author/$login"
                      params={{ login: b.login }}
                      className="inline-flex min-h-11 items-center break-all font-mono text-sm text-signal hover:underline md:min-h-0"
                    >
                      {b.login}
                    </Link>
                    <Chips
                      items={b.list
                        .filter((r) => !sector || r.sector === sector)
                        .map((r) => ({
                          key: String(r.id),
                          label: r.full_name,
                          link: {
                            to: "/repo/$owner/$name",
                            params: { owner: r.owner, name: r.name },
                          },
                        }))}
                    />
                  </li>
                ))}
              </ul>
              <ShowAll
                total={listBuilders.length}
                open={allBuilders}
                onToggle={() => setAllBuilders((v) => !v)}
                what="builders"
              />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

/** Lists on this page show the top 10 first. */
const TOP = 10;
/** Links per row before "+N more". */
const CHIPS = 6;

type ChipLink =
  | { to: "/author/$login"; params: { login: string } }
  | { to: "/repo/$owner/$name"; params: { owner: string; name: string } };

/** A row's builder or repo links as tap-sized chips, the first few shown and the rest behind "+N more". */
function Chips({ items }: { items: { key: string; label: string; link: ChipLink }[] }) {
  const tr = useT();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, CHIPS);
  const chip =
    "inline-flex min-h-11 max-w-full items-center border border-border px-2.5 font-mono text-xs text-muted-foreground hover:border-signal hover:text-signal md:min-h-8";
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {shown.map((it) => (
        <li key={it.key} className="min-w-0 max-w-full">
          {it.link.to === "/author/$login" ? (
            <Link to={it.link.to} params={it.link.params} className={chip}>
              <span className="truncate">{it.label}</span>
            </Link>
          ) : (
            <Link to={it.link.to} params={it.link.params} className={chip}>
              <span className="truncate">{it.label}</span>
            </Link>
          )}
        </li>
      ))}
      {items.length > CHIPS ? (
        <li>
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            className={cn(chip, "text-signal")}
            aria-expanded={all}
          >
            {all ? tr("Show fewer") : `+${items.length - CHIPS} more`}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

function ShowAll({
  total,
  open,
  onToggle,
  what,
}: {
  total: number;
  open: boolean;
  onToggle: () => void;
  what: string;
}) {
  const tr = useT();
  if (total <= TOP) return null;
  return (
    <button type="button" className="btn-ghost mt-3" aria-expanded={open} onClick={onToggle}>
      {open
        ? tr("Show the top {top} only", { top: TOP })
        : tr("Show all {total} {what}", { total, what })}
    </button>
  );
}
