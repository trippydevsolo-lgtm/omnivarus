import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { Breadcrumbs, PageHeader, StateBox, T } from "@/components/kit";
import { SignalBadge } from "@/components/repo-bits";
import { repoQuery, type RepoFull } from "@/lib/radar.queries";
import { builderRatio, formatCompact, formatVelocity, licenseTier } from "@/lib/signals";
import { cn } from "@/lib/utils";

const PRESETS = [
  ["React vs Vue", "facebook/react", "vuejs/core"],
  ["Bun vs Node", "oven-sh/bun", "nodejs/node"],
  ["Fastify vs Express", "fastify/fastify", "expressjs/express"],
  ["Tauri vs Electron", "tauri-apps/tauri", "electron/electron"],
  ["Vite vs Webpack", "vitejs/vite", "webpack/webpack"],
  ["Zod vs Valibot", "colinhacks/zod", "fabian-hiller/valibot"],
] as const;

const split = (full: string) => {
  const m = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(full.trim());
  return m ? { owner: m[1] ?? "", name: m[2] ?? "" } : null;
};

export const Route = createFileRoute("/compare")({
  validateSearch: z.object({
    a: z.string().default("").catch(""),
    b: z.string().default("").catch(""),
  }),
  loaderDeps: ({ search }) => ({ a: search.a, b: search.b }),
  loader: async ({ context, deps }) => {
    const load = async (full: string) => {
      const p = split(full);
      return p ? context.queryClient.ensureQueryData(repoQuery(p.owner, p.name)) : null;
    };
    const [a, b] = await Promise.all([load(deps.a), load(deps.b)]);
    return { a, b };
  },
  head: () => ({
    meta: [
      { title: "Compare repositories head-to-head — FirstBlip" },
      { name: "description", content: "Put any two public GitHub repositories side by side: stars, forks, velocity, momentum and license." },
      { property: "og:title", content: "Compare repositories head-to-head — FirstBlip" },
      { property: "og:description", content: "Side-by-side open-source signals for any two repositories." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Compare,
  errorComponent: () => (
    <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6"><StateBox kind="error">The comparison could not load. Try again shortly.</StateBox></div>
  ),
  notFoundComponent: () => null,
});

type Metric = {
  label: string;
  value: (r: RepoFull) => number;
  text: (r: RepoFull) => string;
  note?: string;
};

const METRICS: Metric[] = [
  { label: "Momentum", value: (r) => r.momentum, text: (r) => r.momentum.toFixed(1) },
  { label: "Stars", value: (r) => r.stars, text: (r) => r.stars.toLocaleString("en-US") },
  { label: "Forks", value: (r) => r.forks, text: (r) => r.forks.toLocaleString("en-US") },
  { label: "Builder ratio", value: (r) => builderRatio(r.stars, r.forks), text: (r) => `${builderRatio(r.stars, r.forks).toFixed(1)}%` },
  { label: "Stars / day", value: (r) => r.stars_per_day, text: (r) => r.stars_per_day.toFixed(1), note: "Lifetime average" },
  { label: "1H velocity", value: (r) => r.v1h, text: (r) => formatVelocity(r.v1h, r.v1h_measured) },
  { label: "24H velocity", value: (r) => r.v24h, text: (r) => formatVelocity(r.v24h, r.v24h_measured) },
  { label: "7D velocity", value: (r) => r.v7d, text: (r) => formatVelocity(r.v7d, r.v7d_measured) },
];

function Slot({ side, repo, wanted }: { side: "A" | "B"; repo: RepoFull | null; wanted: string }) {
  return (
    <div className={cn("min-w-0 border bg-surface p-5", side === "A" ? "border-signal" : "border-hot")}>
      <p className={cn("label-mono", side === "A" ? "text-signal" : "text-hot")}>Side {side}</p>
      {repo ? (
        <>
          <Link to="/repo/$owner/$name" params={{ owner: repo.owner, name: repo.name }} className="mt-2 flex min-w-0 items-center gap-3 hover:text-signal">
            {repo.avatar_url ? <img src={`${repo.avatar_url}&s=96`} alt="" width={40} height={40} className="size-10 shrink-0" /> : null}
            <span className="min-w-0 truncate font-display text-lg font-bold sm:text-xl">{repo.full_name}</span>
          </Link>
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{repo.description}</p>
          <SignalBadge repo={repo} className="mt-3" />
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          {wanted ? `"${wanted}" wasn't found. Check the owner/name spelling.` : "Awaiting selection."}
        </p>
      )}
    </div>
  );
}

function Compare() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const pa = split(search.a);
  const pb = split(search.b);
  // Empty slots keep their hook but never fetch.
  const qa = useQuery({ ...repoQuery(pa?.owner ?? "-", pa?.name ?? "-"), initialData: loaded.a, enabled: pa !== null });
  const qb = useQuery({ ...repoQuery(pb?.owner ?? "-", pb?.name ?? "-"), initialData: loaded.b, enabled: pb !== null });
  const a = pa ? qa.data : null;
  const b = pb ? qb.data : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={<Breadcrumbs><Link to="/">Radar</Link><span>Compare</span></Breadcrumbs>}
        label="Head-to-head"
        title="Compare"
        intro="Put any two public repositories side by side. The stronger measured value wins each row."
      />

      <form
        className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void navigate({ search: { a: String(f.get("a") ?? "").trim(), b: String(f.get("b") ?? "").trim() } });
        }}
      >
        {(["a", "b"] as const).map((k) => (
          <label key={k} className="block">
            <span className="label-mono text-muted-foreground">Repository {k.toUpperCase()}</span>
            <input
              key={search[k]}
              name={k}
              defaultValue={search[k]}
              placeholder="owner/name"
              className="mt-1 h-11 w-full border border-border bg-background px-3 font-mono text-sm outline-hidden focus:border-signal"
            />
          </label>
        ))}
        <button type="submit" className="label-mono h-11 self-end bg-signal px-6 font-bold text-primary-foreground">Compare</button>
      </form>

      <div className="mt-4 flex flex-wrap gap-1">
        {PRESETS.map(([label, pA, pB]) => (
          <Link key={label} to="/compare" search={{ a: pA, b: pB }} className="label-mono border border-border px-2.5 py-1.5 text-foreground/80 hover:border-signal hover:text-signal">
            {label}
          </Link>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Slot side="A" repo={a} wanted={search.a} />
        <Slot side="B" repo={b} wanted={search.b} />
      </div>

      {a && b ? (
        <div className={cn(T.wrap, "mt-6")}>
          <table className={T.table}>
            <thead className={T.head}>
              <tr className={T.headRow}>
                <th scope="col" className="label-mono px-3 py-3 text-left text-muted-foreground">Metric</th>
                <th scope="col" className="label-mono px-3 py-3 text-right text-signal">A</th>
                <th scope="col" className="label-mono px-3 py-3 text-right text-hot">B</th>
              </tr>
            </thead>
            <tbody>
              {METRICS.map((m) => {
                const va = m.value(a);
                const vb = m.value(b);
                return (
                  <tr key={m.label} className="border-b border-border">
                    <th scope="row" className="px-3 py-3 text-left font-normal">
                      {m.label}
                      {m.note ? <span className="label-mono ml-2 text-muted-foreground">{m.note}</span> : null}
                    </th>
                    <td className={cn("px-3 py-3 text-right font-mono tabular-nums", va > vb ? "bg-signal/10 font-bold text-signal" : "text-muted-foreground")}>{m.text(a)}</td>
                    <td className={cn("px-3 py-3 text-right font-mono tabular-nums", vb > va ? "bg-hot/10 font-bold text-hot" : "text-muted-foreground")}>{m.text(b)}</td>
                  </tr>
                );
              })}
              <tr className="border-b border-border">
                <th scope="row" className="px-3 py-3 text-left font-normal">Language</th>
                <td className="px-3 py-3 text-right font-mono">{a.language ?? "—"}</td>
                <td className="px-3 py-3 text-right font-mono">{b.language ?? "—"}</td>
              </tr>
              <tr>
                <th scope="row" className="px-3 py-3 text-left font-normal">License tier</th>
                <td className="px-3 py-3 text-right font-mono">{licenseTier(a.license)} · {a.license ?? "none"}</td>
                <td className="px-3 py-3 text-right font-mono">{licenseTier(b.license)} · {b.license ?? "none"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <StateBox className="mt-8">Pick two repositories — presets above, or type owner/name for any public repository.</StateBox>
      )}
      <p className="mt-3 text-xs text-muted-foreground">≈ values are estimates; a velocity win only counts when both sides are measured.</p>
    </div>
  );
}
