import { RouteError } from "@/components/route-states";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { ArrowLeft, Check, Download, Link2, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Breadcrumbs, InfoTip, PageHeader, StateBox, T } from "@/components/kit";
import { SignalBadge } from "@/components/repo-bits";
import { supabase } from "@/integrations/supabase/client";
import { busFactor, setupMinutes, verdicts } from "@/lib/compare";
import { integrityChecks, setupReadiness } from "@/lib/dossier";
import { earlyView } from "@/lib/early";
import type { GlossaryKey } from "@/lib/glossary";
import { pqGrade } from "@/lib/pq";
import { listQuery, repoQuery, type RepoFull } from "@/lib/radar.queries";
import {
  builderRatio,
  formatCompact,
  formatMomentum,
  formatVelocity,
  hasGrowthEvidence,
  licenseShort,
  licenseTier,
  measuredMomentum,
} from "@/lib/signals";
import { cn } from "@/lib/utils";
import { isAdult } from "@/lib/adult";
import { shareImage, previewText } from "@/lib/feeds";

import { msg, useT, useNum } from "@/i18n";
const PRESETS = [
  ["React vs Vue", "facebook/react", "vuejs/core"],
  ["Bun vs Node", "oven-sh/bun", "nodejs/node"],
  ["Fastify vs Express", "fastify/fastify", "expressjs/express"],
  ["Tauri vs Electron", "tauri-apps/tauri", "electron/electron"],
  ["Vite vs Webpack", "vitejs/vite", "webpack/webpack"],
  ["Zod vs Valibot", "colinhacks/zod", "fabian-hiller/valibot"],
] as const;

const KEYS = ["a", "b", "c", "d"] as const;
/** One look per column: colour plus a dash pattern, so the chart never relies on colour alone. */
const SERIES = [
  { text: "text-signal", stroke: "stroke-signal", bg: "bg-signal", dash: undefined },
  { text: "text-foreground", stroke: "stroke-foreground", bg: "bg-foreground", dash: "7 4" },
  { text: "text-ice", stroke: "stroke-ice", bg: "bg-ice", dash: "2 4" },
  {
    text: "text-muted-foreground",
    stroke: "stroke-muted-foreground",
    bg: "bg-muted-foreground",
    dash: "10 3 2 3",
  },
] as const;
const RANGES = [7, 30, 90] as const;

const split = (full: string) => {
  const m = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(full.trim());
  return m ? { owner: m[1] ?? "", name: m[2] ?? "" } : null;
};
const slot = z.string().default("").catch("");

export const Route = createFileRoute("/compare")({
  validateSearch: z.object({ a: slot, b: slot, c: slot, d: slot }),
  // Empty slots stay out of the address: /compare, not /compare?a=&b=&c=&d=.
  search: { middlewares: [stripSearchParams({ a: "", b: "", c: "", d: "" })] },
  loaderDeps: ({ search }) => ({ a: search.a, b: search.b, c: search.c, d: search.d }),
  loader: async ({ context, deps }) => {
    const load = async (full: string) => {
      const p = split(full);
      return p ? context.queryClient.ensureQueryData(repoQuery(p.owner, p.name)) : null;
    };
    const [a, b, c, d] = await Promise.all([
      load(deps.a),
      load(deps.b),
      load(deps.c),
      load(deps.d),
    ]);
    return { a, b, c, d };
  },
  head: ({ loaderData }) => {
    // A comparison of two or more tracked repos gets its own title and preview picture, so a
    // shared link says what it compares. Flagged and adult repos never name the link.
    const shown = [loaderData?.a, loaderData?.b, loaderData?.c, loaderData?.d].filter(
      (r): r is RepoFull => !!r && !r.flagged && !isAdult(r),
    );
    if (shown.length >= 2) {
      // Short names alone ("core") or repeated names say too little: then every repo goes by its
      // full name, so the title never mixes "react" with "vuejs/core".
      const names = shown.map((r) => r.name.toLowerCase());
      const full = names.some((n) => n.length <= 4) || new Set(names).size < names.length;
      const vs = shown.map((r) => (full ? r.full_name : r.name)).join(" vs ");
      const qs = new URLSearchParams(
        shown.map((r, i) => [KEYS[i] ?? "a", r.full_name] as [string, string]),
      ).toString();
      return {
        meta: [
          { title: `${vs} — compared on Omnivarus` },
          {
            name: "description",
            content:
              `${shown.map((r) => r.full_name).join(" vs ")} side by side: star growth, momentum, Early Signal, maintainers, licence, post-quantum readiness and setup.`.slice(
                0,
                158,
              ),
          },
          { property: "og:title", content: previewText(`${vs} — compared on Omnivarus`) },
          {
            property: "og:description",
            content: previewText(
              "Side-by-side open-source signals with plain verdicts. Only measured numbers win.",
            ),
          },
          { property: "og:type", content: "website" },
          ...shareImage(`/api/public/og/compare?${qs}`, `${vs}, compared on Omnivarus`),
        ],
      };
    }
    return {
      meta: [
        { title: "Compare repositories head-to-head — Omnivarus" },
        {
          name: "description",
          content:
            "Put up to four public GitHub repositories side by side: star growth, momentum, Early Signal, maintainers, licence, post-quantum readiness and setup.",
        },
        {
          property: "og:title",
          content: previewText("Compare repositories head-to-head — Omnivarus"),
        },
        {
          property: "og:description",
          content: previewText(
            "Side-by-side open-source signals for up to four repositories, with plain verdicts.",
          ),
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Compare,
  errorComponent: ({ reset }) => (
    <RouteError reset={reset}>
      {msg("The comparison could not load. Try again shortly.")}
    </RouteError>
  ),
  notFoundComponent: () => null,
});

/** One slot's repository. Empty slots keep their hook but never fetch. */
function useSlot(full: string, initial: RepoFull | null) {
  const p = split(full);
  const q = useQuery({
    ...repoQuery(p?.owner ?? "-", p?.name ?? "-"),
    initialData: initial,
    enabled: p !== null,
  });
  return p ? (q.data ?? null) : null;
}

/** Community votes over the last 7 days for one repo; 0 until someone votes. */
function useVotes(fullName: string | null) {
  const name = fullName?.toLowerCase() ?? "";
  const { data } = useQuery({
    queryKey: ["community", "votes", name],
    enabled: name !== "",
    queryFn: async () => {
      const { data: rows, error } = await supabase.rpc("repo_vote_counts", { repo: name });
      if (error) throw error;
      return rows;
    },
  });
  return data ? data.reduce((sum, r) => sum + r.votes, 0) : null;
}

/** Everything the table and verdicts read from one dossier. */
function derive(repo: RepoFull) {
  const now = new Date(repo.fetched_at).getTime();
  const d = repo.details;
  const authors = d?.commits.authors ?? [];
  const sampled = d?.commits.sampled ?? 0;
  const commits7d = d ? d.commits.in7d : null;
  const setup = d ? setupReadiness(d.root) : null;
  const anyMeasured = repo.v1h_measured || repo.v24h_measured || repo.v7d_measured;
  const langs = d?.languages ?? [];
  const langTotal = langs.reduce((s, l) => s + l.bytes, 0);
  return {
    repo,
    commits7d,
    commitsText: d ? `${d.commits.in7d}${d.commits.capped7d ? "+" : ""}` : null,
    committers: d ? authors.length : null,
    topShare: authors[0] && sampled > 0 ? Math.round((authors[0].count / sampled) * 100) : null,
    bus: busFactor(
      authors.map((a) => a.count),
      sampled,
    ),
    daysSincePush: repo.pushed_at
      ? Math.max(0, Math.floor((now - new Date(repo.pushed_at).getTime()) / 86_400_000))
      : null,
    passed: integrityChecks({
      gain24h: repo.gain_24h,
      commits7d,
      stars: repo.stars,
      forks: repo.forks,
    }).filter((c) => c.ok).length,
    setup,
    tier: licenseTier(repo.license),
    measured: anyMeasured ? measuredMomentum(repo) : null,
    early: earlyView(repo),
    pq: repo.scan ? repo.scan.score : undefined,
    languages:
      langTotal > 0
        ? langs
            .slice(0, 3)
            .map((l) => `${l.name} ${Math.round((l.bytes / langTotal) * 100)}%`)
            .join(" · ")
        : null,
  };
}
type Derived = ReturnType<typeof derive>;

type Row = {
  label: string;
  info?: GlossaryKey;
  note?: string;
  cells: { text: ReactNode; score: number | null }[];
};

/** Marks the single best cell of a row; ties and missing values win nothing. */
function winners(row: Row): boolean[] {
  const scores = row.cells.map((c) => c.score);
  const known = scores.filter((s): s is number => s !== null);
  const best = Math.max(...known);
  const unique = known.filter((s) => s === best).length === 1 && known.length > 1;
  return scores.map((s) => unique && s === best);
}

/** A muted, translated cell note. */
function Muted({ text }: { text: string }) {
  const tr = useT();
  return <span className="text-muted-foreground">{tr(text)}</span>;
}

const warming = <Muted text={msg("Warming up")} />;
const none = <span className="text-muted-foreground">—</span>;

function buildRows(
  items: Derived[],
  votes: (number | null)[],
  num: (n: number) => string,
): { title: string; rows: Row[] }[] {
  const each = (fn: (d: Derived, i: number) => { text: ReactNode; score: number | null }) =>
    items.map(fn);
  const vel = (key: "v24h" | "v7d") =>
    each(({ repo }) => ({
      text: formatVelocity(repo[key], repo[`${key}_measured`]),
      score: repo[`${key}_measured`] ? repo[key] : null,
    }));
  return [
    {
      title: msg("Signal"),
      rows: [
        {
          label: msg("Early Signal"),
          info: "early",
          cells: each(({ early }) =>
            early.state === "ready"
              ? { text: `${early.score} · ${early.direction}`, score: early.score }
              : { text: warming, score: null },
          ),
        },
        {
          label: msg("Momentum"),
          info: "momentum",
          cells: each(({ repo }) => ({
            text: formatMomentum(repo) ?? msg("warming up"),
            score: hasGrowthEvidence(repo) ? repo.momentum : null,
          })),
        },
        {
          label: msg("Stars"),
          cells: each(({ repo }) => ({
            text: num(repo.stars),
            score: repo.stars,
          })),
        },
        {
          label: msg("Forks"),
          cells: each(({ repo }) => ({
            text: num(repo.forks),
            score: repo.forks,
          })),
        },
        {
          label: msg("Builder ratio"),
          info: "builderRatio",
          cells: each(({ repo }) => ({
            text: `${builderRatio(repo.stars, repo.forks).toFixed(1)}%`,
            score: builderRatio(repo.stars, repo.forks),
          })),
        },
        { label: msg("24h velocity"), info: "estimate", cells: vel("v24h") },
        { label: msg("7d velocity"), cells: vel("v7d") },
        {
          label: msg("Stars / day"),
          note: msg("Lifetime average"),
          cells: each(({ repo }) => ({
            text: repo.stars_per_day.toFixed(1),
            score: repo.stars_per_day,
          })),
        },
      ],
    },
    {
      title: msg("Trust and people"),
      rows: [
        {
          label: msg("Star integrity"),
          info: "integrity",
          cells: each(({ passed }) => ({ text: `${passed} of 3 checks`, score: passed })),
        },
        {
          label: msg("Commits / 7d"),
          cells: each(({ commits7d, commitsText }) =>
            commitsText === null
              ? { text: none, score: null }
              : { text: commitsText, score: commits7d },
          ),
        },
        {
          label: msg("Committers / 90d"),
          cells: each(({ committers }) =>
            committers === null
              ? { text: none, score: null }
              : { text: `${committers}${committers === 8 ? "+" : ""}`, score: committers },
          ),
        },
        {
          label: msg("Top author share"),
          info: "concentration",
          note: msg("Lower is better"),
          cells: each(({ topShare, bus }) =>
            topShare === null
              ? { text: none, score: null }
              : { text: `${topShare}%${bus ? ` · bus factor ≈ ${bus}` : ""}`, score: -topShare },
          ),
        },
        {
          label: msg("Community signals"),
          note: msg("Votes, last 7 days"),
          cells: each((_, i) => {
            const v = votes[i] ?? null;
            return v === null
              ? { text: none, score: null }
              : { text: v === 0 ? msg("No votes yet") : num(v), score: v > 0 ? v : null };
          }),
        },
      ],
    },
    {
      title: msg("Risk and setup"),
      rows: [
        {
          label: msg("Licence"),
          cells: each(({ tier, repo }) => ({
            text:
              tier === "Custom"
                ? "Custom license · read the file"
                : `${tier} · ${licenseShort(repo.license)}`,
            score: null,
          })),
        },
        {
          label: msg("Post-quantum readiness"),
          info: "pqScore",
          cells: each(({ pq }) =>
            pq === undefined
              ? { text: <Muted text={msg("Not scanned")} />, score: null }
              : { text: pq === null ? pqGrade(null) : `${pq} · ${pqGrade(pq)}`, score: pq },
          ),
        },
        {
          label: msg("Setup"),
          note: msg("Estimated time to first run"),
          cells: each(({ setup }) =>
            setup
              ? {
                  text: `${setup.label} · ${setup.time}`,
                  score: -(setupMinutes(setup.time) ?? 999),
                }
              : { text: none, score: null },
          ),
        },
        {
          label: msg("Languages"),
          cells: each(({ languages, repo }) => ({
            text: languages ?? repo.language ?? none,
            score: null,
          })),
        },
      ],
    },
  ];
}

/** Star growth of every repo since the start of the window, drawn on one scale. */
function OverlayChart({ items }: { items: Derived[] }) {
  const tr = useT();
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const W = 720;
  const H = 240;
  const now = Math.max(...items.map((d) => new Date(d.repo.fetched_at).getTime()));
  const start = now - range * 86_400_000;
  const series = items.map((d) => {
    const pts = d.repo.snapshots
      .map((p) => ({ t: new Date(p.taken_at).getTime(), stars: p.stars }))
      .filter((p) => p.t >= start && p.t <= now);
    const base = pts[0]?.stars ?? 0;
    return pts.length >= 2 && base > 0
      ? pts.map((p) => ({ t: p.t, pct: ((p.stars - base) / base) * 100 }))
      : null;
  });
  const all = series.flatMap((s) => (s ?? []).map((p) => p.pct));
  const min = Math.min(0, ...all);
  const max = Math.max(0.1, ...all);
  const x = (t: number) => ((t - start) / (now - start)) * W;
  const y = (v: number) => H - 12 - ((v - min) / (max - min)) * (H - 24);
  // A chart of a few hours of readings is a flat line; wait for a full day.
  const firstReading = Math.min(
    ...items.flatMap((d) => d.repo.snapshots.map((p) => new Date(p.taken_at).getTime())),
  );
  const drawn = series.some((s) => s !== null) && now - firstReading >= 86_400_000;
  return (
    <section aria-labelledby="chart-heading" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="chart-heading" className="font-display text-2xl font-bold uppercase">
            {tr("Star growth, overlaid")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {tr(
              "Percentage change since the start of the window, so big and small repos share one scale.",
            )}
          </p>
        </div>
        <div role="group" aria-label={tr("Chart range")} className="well inline-flex gap-0.5 p-0.5">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={cn(
                "label-mono min-h-9 px-3",
                range === r
                  ? "bg-signal text-primary-foreground"
                  : "text-foreground/80 hover:text-signal",
              )}
            >
              {r}D
            </button>
          ))}
        </div>
      </div>
      {drawn ? (
        <div className="panel mt-4 p-3">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Star growth over the last ${range} days: ${items
              .map((d, i) => {
                const s = series[i];
                const last = s ? s[s.length - 1] : undefined;
                return `${d.repo.full_name} ${last ? `${last.pct >= 0 ? "+" : ""}${last.pct.toFixed(1)}%` : "warming up"}`;
              })
              .join(", ")}`}
          >
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1="0"
                x2={W}
                y1={H * f}
                y2={H * f}
                className="stroke-border"
                strokeOpacity="0.6"
                strokeDasharray="2 6"
                strokeWidth="1"
              />
            ))}
            <line x1="0" x2={W} y1={y(0)} y2={y(0)} className="stroke-border" strokeWidth="1" />
            {series.map((s, i) =>
              s ? (
                <polyline
                  key={items[i]?.repo.id ?? i}
                  points={s.map((p) => `${x(p.t).toFixed(1)},${y(p.pct).toFixed(1)}`).join(" ")}
                  fill="none"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeDasharray={SERIES[i]?.dash}
                  className={SERIES[i]?.stroke}
                />
              ) : null,
            )}
          </svg>
        </div>
      ) : (
        <StateBox kind="warming" className="mt-4">
          {tr("Warming up — the chart appears once these repos have a full day of readings.")}
        </StateBox>
      )}
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {items.map((d, i) => {
          const s = series[i];
          const last = s ? s[s.length - 1] : undefined;
          return (
            <li key={d.repo.id} className="flex min-w-0 items-center gap-2 font-mono text-xs">
              <svg viewBox="0 0 28 4" className="h-1 w-7 shrink-0" aria-hidden="true">
                <line
                  x1="0"
                  x2="28"
                  y1="2"
                  y2="2"
                  strokeWidth="3"
                  strokeDasharray={SERIES[i]?.dash}
                  className={SERIES[i]?.stroke}
                />
              </svg>
              <span className="truncate">{d.repo.full_name}</span>
              <span className="text-muted-foreground">
                {last
                  ? `${last.pct >= 0 ? "+" : "−"}${Math.abs(last.pct).toFixed(1)}%`
                  : tr("warming up")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Compare() {
  const tr = useT();
  const num = useNum();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const slots = [
    useSlot(search.a, loaded.a),
    useSlot(search.b, loaded.b),
    useSlot(search.c, loaded.c),
    useSlot(search.d, loaded.d),
  ];
  const wanted = KEYS.map((k) => search[k].trim());
  const votes = [
    useVotes(slots[0]?.full_name ?? null),
    useVotes(slots[1]?.full_name ?? null),
    useVotes(slots[2]?.full_name ?? null),
    useVotes(slots[3]?.full_name ?? null),
  ];
  const picked = slots.flatMap((repo, i) => (repo ? [{ repo, i }] : []));
  const items = picked.map((p) => derive(p.repo));
  const pickedVotes = picked.map((p) => votes[p.i] ?? null);
  const missing = wanted.filter((w, i) => w !== "" && !slots[i]);

  // Suggestions for whatever is being typed, a moment after typing stops.
  const [typed, setTyped] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setTerm(typed.trim()), 250);
    return () => clearTimeout(id);
  }, [typed]);
  const suggest = useQuery({
    ...listQuery({ q: term, sector: "", lang: "", sort: "stars", asc: false, page: 1, size: 8 }),
    enabled: term.length >= 2,
  });

  const go = (names: string[]) => {
    const list = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
    void navigate({
      search: { a: list[0] ?? "", b: list[1] ?? "", c: list[2] ?? "", d: list[3] ?? "" },
    });
  };
  const current = picked.map((p) => p.repo.full_name);

  const v =
    items.length >= 2
      ? verdicts(
          items.map((d) => ({
            name: d.repo.name,
            measured: d.measured,
            topShare: d.topShare,
            commits7d: d.commits7d,
            daysSincePush: d.daysSincePush,
            licenseTier: d.tier,
            securityPolicy: d.repo.details ? d.repo.details.securityPolicy : null,
            dependencyUpdates: d.repo.details ? d.repo.details.dependabot : null,
            pqScore: d.pq ?? null,
            setupMinutes: d.setup ? setupMinutes(d.setup.time) : null,
          })),
        )
      : null;
  const verdictList = v
    ? ([
        ["Speed", v.speed],
        ["Stability", v.stability],
        ["Safety", v.safety],
        ["Setup", v.setup],
      ] as const)
    : [];
  const groups = items.length >= 2 ? buildRows(items, pickedVotes, num) : [];

  const [copied, setCopied] = useState(false);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Couldn't copy — copy the address from your browser instead.");
    }
  };
  const [drawing, setDrawing] = useState(false);
  const downloadImage = async () => {
    setDrawing(true);
    try {
      const { compareCard } = await import("@/lib/compare-image");
      const blob = await compareCard(
        items.map((d) => ({
          name: d.repo.full_name,
          stats: [
            ["Momentum", formatMomentum(d.repo) ?? "Warming up"],
            ["Stars", formatCompact(d.repo.stars)],
            ["24h", formatVelocity(d.repo.v24h, d.repo.v24h_measured)],
            [
              "Early Signal",
              d.early.state === "ready"
                ? String(d.early.score)
                : d.early.state === "thin"
                  ? "Not enough evidence"
                  : "Warming up",
            ],
          ],
        })),
        verdictList.map(([title, verdict]) => `${title}: ${tr(verdict.text)}`),
        window.location.href,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `omnivarus-${current.map((n) => n.split("/")[1]).join("-vs-")}.png`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast("The image could not be made. Try again.");
    } finally {
      setDrawing(false);
    }
  };

  return (
    <div className="mx-auto max-w-[100rem] px-4 py-12 sm:px-6">
      <PageHeader
        crumbs={
          <Breadcrumbs>
            <Link to="/">{tr("Radar")}</Link>
            <span>{tr("Compare")}</span>
          </Breadcrumbs>
        }
        label={tr("Head-to-head")}
        title={tr("Compare GitHub Repositories")}
        intro={tr(
          "Put up to four public repositories side by side. The single best measured value wins each row; ties and estimates win nothing.",
        )}
      />

      <form
        className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          go(KEYS.map((k) => String(f.get(k) ?? "")));
        }}
      >
        {KEYS.map((k, i) => (
          <label key={k} className="block min-w-0">
            <span className="label-mono text-muted-foreground">
              {tr("Repository")} {i + 1}
              {i > 1 ? tr(" · optional") : ""}
            </span>
            <input
              key={search[k]}
              name={k}
              defaultValue={search[k]}
              list="compare-suggestions"
              onChange={(e) => setTyped(e.target.value)}
              placeholder={tr("owner/name")}
              autoComplete="off"
              spellCheck={false}
              className="field mt-1 h-11 w-full px-3 font-mono text-sm"
            />
          </label>
        ))}
        <button
          type="submit"
          className="label-mono h-11 self-end bg-signal px-6 font-bold text-primary-foreground sm:col-span-2 lg:col-span-1"
        >
          {tr("Compare")}
        </button>
        <datalist id="compare-suggestions">
          {(suggest.data?.rows ?? []).map((r) => (
            <option
              key={r.id}
              value={r.full_name}
            >{`★ ${formatCompact(r.stars)} · ${r.sector}`}</option>
          ))}
        </datalist>
      </form>

      <div className="mt-4 flex flex-wrap gap-1">
        {PRESETS.map(([label, pA, pB]) => (
          <Link key={label} to="/compare" search={{ a: pA, b: pB }} className="chip">
            {label}
          </Link>
        ))}
      </div>

      {missing.length > 0 ? (
        <StateBox kind="error" className="mt-6">
          {missing.map((m) => `“${m}”`).join(", ")}{" "}
          {tr(
            "isn’t tracked yet or wasn’t found. Check the spelling, or open its dossier to add it (sign-in needed).",
          )}
        </StateBox>
      ) : null}

      {items.length === 0 ? (
        <StateBox className="mt-8">
          {tr(
            "Pick at least two repositories — a preset above, or type owner/name for any tracked repository. Signed-in members can add others from their dossier.",
          )}
        </StateBox>
      ) : (
        <ul
          className={cn(
            "mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2",
            items.length > 2 && "xl:grid-cols-4",
          )}
        >
          {items.map(({ repo }, i) => (
            <li key={repo.id} className="panel flex min-w-0 flex-col p-4">
              <p className={cn("label-mono flex items-center gap-2", SERIES[i]?.text)}>
                <svg viewBox="0 0 28 4" className="h-1 w-7 shrink-0" aria-hidden="true">
                  <line
                    x1="0"
                    x2="28"
                    y1="2"
                    y2="2"
                    strokeWidth="3"
                    strokeDasharray={SERIES[i]?.dash}
                    className={SERIES[i]?.stroke}
                  />
                </svg>
                {tr("Repo")} {i + 1}
              </p>
              <Link
                to="/repo/$owner/$name"
                params={{ owner: repo.owner, name: repo.name }}
                className="mt-2 flex min-w-0 items-center gap-3 hover:text-signal"
              >
                {repo.avatar_url ? (
                  <img
                    src={`${repo.avatar_url}&s=96`}
                    alt=""
                    width={36}
                    height={36}
                    className="avatar size-9 shrink-0"
                  />
                ) : null}
                <span className="min-w-0 break-words font-display text-base font-bold">
                  {repo.full_name}
                </span>
              </Link>
              <p dir="auto" className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                {repo.description ?? tr("No description provided.")}
              </p>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
                <SignalBadge repo={repo} />
                <span className="ml-auto flex gap-1">
                  {i > 0 ? (
                    <button
                      type="button"
                      aria-label={tr("Move {fullName} left", { fullName: repo.full_name })}
                      onClick={() => {
                        const next = [...current];
                        [next[i - 1], next[i]] = [next[i] ?? "", next[i - 1] ?? ""];
                        go(next);
                      }}
                      className="inline-flex size-9 items-center justify-center bg-foreground/[0.06] text-muted-foreground transition-colors hover:bg-signal/10 hover:text-signal"
                    >
                      <ArrowLeft className="size-4" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={tr("Remove {fullName}", { fullName: repo.full_name })}
                    onClick={() => go(current.filter((_, j) => j !== i))}
                    className="inline-flex size-9 items-center justify-center bg-foreground/[0.06] text-muted-foreground transition-colors hover:bg-signal/10 hover:text-signal"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {items.length === 1 ? (
        <StateBox className="mt-6">{tr("Add a second repository to compare.")}</StateBox>
      ) : null}

      {v ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => void copyLink()} className="btn-ghost gap-2">
              {copied ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Link2 className="size-4" aria-hidden="true" />
              )}
              <span aria-live="polite">{copied ? tr("Link copied") : tr("Copy link")}</span>
            </button>
            <button
              type="button"
              disabled={drawing}
              onClick={() => void downloadImage()}
              className="btn-ghost gap-2"
            >
              <Download className="size-4" aria-hidden="true" />{" "}
              {drawing ? tr("Drawing…") : tr("Download image")}
            </button>
          </div>

          <section aria-labelledby="verdict-heading" className="mt-12">
            <h2 id="verdict-heading" className="font-display text-2xl font-bold uppercase">
              {tr("Verdicts")}
            </h2>
            <ul className="panel mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
              {verdictList.map(([title, verdict]) => (
                <li key={title} className="p-5 shadow-[-1px_-1px_0_0_var(--border)]">
                  <p className="label-mono text-muted-foreground">{title}</p>
                  <p
                    className={cn(
                      "mt-2 break-words font-display text-lg font-bold",
                      !verdict.winner && "text-muted-foreground",
                    )}
                  >
                    {verdict.winner ?? tr("No clear leader")}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{tr(verdict.text)}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              {tr("Worked out by fixed rules from public data. A reading aid, not advice.")}
            </p>
          </section>

          <OverlayChart items={items} />

          {groups.map((g) => (
            <section key={g.title} className="mt-12" aria-label={tr(g.title)}>
              <h2 className="font-display text-2xl font-bold uppercase">{tr(g.title)}</h2>

              {/* Phone: one card per metric */}
              <ul className="mt-4 grid grid-cols-1 gap-3 md:hidden">
                {g.rows.map((row) => {
                  const win = winners(row);
                  return (
                    <li key={tr(row.label)} className="panel p-4">
                      <p className="label-mono flex items-center gap-1 text-muted-foreground">
                        {tr(row.label)}
                        {row.info ? <InfoTip term={row.info} className="-my-1" /> : null}
                      </p>
                      {row.note ? (
                        <p className="text-xs text-muted-foreground">{tr(row.note)}</p>
                      ) : null}
                      <dl className="mt-3 space-y-2">
                        {row.cells.map((c, i) => (
                          <div
                            key={items[i]?.repo.id ?? i}
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3"
                          >
                            <dt className="truncate font-mono text-xs text-muted-foreground">
                              {items[i]?.repo.name}
                            </dt>
                            <dd
                              className={cn(
                                "text-right font-mono text-sm tabular-nums",
                                win[i] && "font-bold text-signal",
                              )}
                            >
                              {typeof c.text === "string" ? tr(c.text) : c.text}
                              {win[i] ? <span className="sr-only"> {tr("(best)")}</span> : null}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </li>
                  );
                })}
              </ul>

              {/* Tablet and up: table */}
              <div className={cn(T.wrap, "mt-4 hidden md:block")}>
                <table className={cn(T.table, "table-fixed")}>
                  <caption className="sr-only">
                    {tr("Side-by-side comparison of the chosen repositories")}
                  </caption>
                  <thead className={T.head}>
                    <tr className={T.headRow}>
                      <th scope="col" className={cn(T.th, "w-[22%]")}>
                        {tr("Metric")}
                      </th>
                      {items.map(({ repo }, i) => (
                        <th
                          key={repo.id}
                          scope="col"
                          className={cn(T.thNum, "truncate", SERIES[i]?.text)}
                        >
                          {repo.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((row) => {
                      const win = winners(row);
                      return (
                        <tr key={tr(row.label)} className={T.row}>
                          <th scope="row" className="px-3 py-3 text-left align-top font-normal">
                            <span className="inline-flex items-center gap-1">
                              {tr(row.label)}
                              {row.info ? <InfoTip term={row.info} className="-my-1" /> : null}
                            </span>
                            {row.note ? (
                              <span className="block text-xs text-muted-foreground">
                                {tr(row.note)}
                              </span>
                            ) : null}
                          </th>
                          {row.cells.map((c, i) => (
                            <td
                              key={items[i]?.repo.id ?? i}
                              className={cn(
                                T.tdNum,
                                "break-words align-top",
                                win[i]
                                  ? "bg-signal/10 font-bold text-signal"
                                  : "text-foreground/90",
                              )}
                            >
                              {typeof c.text === "string" ? tr(c.text) : c.text}
                              {win[i] ? <span className="sr-only"> {tr("(best)")}</span> : null}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          <p className="mt-4 text-xs text-muted-foreground">
            {tr(
              "≈ values are estimates and never win a row. Dashes mean GitHub data for that repo hasn’t been read yet.",
            )}
          </p>
        </>
      ) : null}
    </div>
  );
}
