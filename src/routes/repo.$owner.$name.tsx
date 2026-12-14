import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useHydrated } from "@tanstack/react-router";
import { ArrowUpRight, Copy, GitFork, Star, Swords } from "lucide-react";
import { toast } from "sonner";

import { SectionLabel, SectorChip, SignalBadge, Velocity, WatchButton } from "@/components/repo-bits";
import { Sparkline } from "@/components/sparkline";
import { repoQuery } from "@/lib/radar.queries";
import { builderRatio, formatCompact, licenseTier } from "@/lib/signals";

export const Route = createFileRoute("/repo/$owner/$name")({
  loader: async ({ context, params }) => {
    const repo = await context.queryClient.ensureQueryData(repoQuery(params.owner, params.name));
    if (!repo) throw notFound();
    return repo;
  },
  head: ({ loaderData }) =>
    loaderData
      ? {
          meta: [
            { title: `${loaderData.full_name} — momentum & velocity · FirstBlip` },
            {
              name: "description",
              content: `${loaderData.full_name}: ${formatCompact(loaderData.stars)} stars, momentum ${loaderData.momentum.toFixed(1)}. ${loaderData.description ?? ""}`.slice(0, 158),
            },
            { property: "og:title", content: `${loaderData.full_name} — FirstBlip dossier` },
            { property: "og:description", content: (loaderData.description ?? "Repository signal dossier").slice(0, 158) },
            { property: "og:type", content: "article" },
            { name: "twitter:card", content: "summary" },
          ],
        }
      : { meta: [{ title: "Repository — FirstBlip" }, { name: "robots", content: "noindex" }] },
  component: RepoPage,
  errorComponent: () => (
    <p className="label-mono mx-auto max-w-7xl px-6 py-24 text-warn">This dossier could not load. Try again shortly.</p>
  ),
  notFoundComponent: NotFound,
});

function NotFound() {
  const { owner, name } = Route.useParams();
  return (
    <div className="mx-auto max-w-3xl px-6 py-24">
      <p className="label-mono text-hot">No contact</p>
      <h1 className="mt-2 break-words font-display text-3xl font-bold">{owner}/{name}</h1>
      <p className="mt-4 text-muted-foreground">
        This repository isn't in the catalogue and GitHub didn't return it. It may be private, renamed or misspelled.
      </p>
      <Link to="/screener" className="label-mono mt-6 inline-block border border-signal px-4 py-2 text-signal">Back to screener</Link>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="bg-background p-4">
      <dt className="label-mono text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</dd>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function RepoPage() {
  const initial = Route.useLoaderData();
  const { owner, name } = Route.useParams();
  const { data } = useSuspenseQuery({ ...repoQuery(owner, name), initialData: initial });
  const repo = data ?? initial;
  const hydrated = useHydrated();
  const ageDays = Math.max(1, Math.floor((new Date(repo.fetched_at).getTime() - new Date(repo.repo_created_at).getTime()) / 86_400_000));
  const tier = licenseTier(repo.license);
  const langs = repo.details?.languages ?? [];
  const langTotal = langs.reduce((s, l) => s + l.bytes, 0);
  const contributors = repo.details?.contributors ?? [];
  const contribTotal = contributors.reduce((s, c) => s + c.contributions, 0);
  const topShare = contribTotal > 0 && contributors[0] ? Math.round((contributors[0].contributions / contribTotal) * 100) : null;
  const badgePath = `/api/public/badge/${repo.owner}/${repo.name}`;
  const origin = hydrated ? window.location.origin : "";
  const markdown = `[![FirstBlip momentum](${origin}${badgePath})](${origin}/repo/${repo.owner}/${repo.name})`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <SectionLabel>Repository dossier</SectionLabel>
      <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-4">
            {repo.avatar_url ? <img src={`${repo.avatar_url}&s=128`} alt="" width={56} height={56} className="size-14 shrink-0 border border-border" /> : null}
            <h1 className="min-w-0 break-words font-display text-2xl font-black sm:text-4xl">
              <span className="text-muted-foreground">{repo.owner}/</span>{repo.name}
            </h1>
          </div>
          <p className="mt-4 max-w-3xl text-muted-foreground">{repo.description ?? "No description provided."}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <SignalBadge repo={repo} />
            <SectorChip sector={repo.sector} />
            {repo.language ? <span className="label-mono text-muted-foreground">{repo.language}</span> : null}
            {repo.archived ? <span className="label-mono text-warn">Archived</span> : null}
            {repo.topics.slice(0, 6).map((t) => (
              <span key={t} className="label-mono text-muted-foreground">#{t}</span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <WatchButton fullName={repo.full_name} withLabel />
          <Link
            to="/compare"
            search={{ a: repo.full_name }}
            className="label-mono inline-flex items-center gap-2 border border-border px-3 py-1.5 text-muted-foreground hover:border-hot hover:text-hot"
          >
            <Swords className="size-4" /> Compare
          </Link>
          <a
            href={`https://github.com/${repo.full_name}`}
            target="_blank"
            rel="noreferrer"
            className="label-mono inline-flex items-center gap-2 bg-signal px-3 py-1.5 font-bold text-primary-foreground"
          >
            GitHub <ArrowUpRight className="size-4" />
          </a>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-px border border-border bg-border lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="bg-surface p-6">
          <p className="label-mono text-hot">Momentum score</p>
          <p className="mt-2 font-display text-6xl font-black tabular-nums sm:text-7xl">{repo.momentum.toFixed(1)}</p>
          <p className="mt-3 text-sm text-muted-foreground">3·v₁ₕ + 1.5·v₂₄ₕ + 0.5·v₇d. Not a percentage and not advice.</p>
        </div>
        <dl className="grid grid-cols-3 gap-px bg-border">
          {([
            ["1H velocity", repo.v1h, repo.v1h_measured],
            ["24H velocity", repo.v24h, repo.v24h_measured],
            ["7D velocity", repo.v7d, repo.v7d_measured],
          ] as const).map(([label, v, m]) => (
            <div key={label} className="bg-background p-4 sm:p-6">
              <dt className="label-mono text-muted-foreground">{label}</dt>
              <dd className="mt-2 text-xl sm:text-3xl"><Velocity value={v} measured={m} /></dd>
              <p className="label-mono mt-2 text-muted-foreground">{m ? "Measured" : "≈ Estimate"}</p>
            </div>
          ))}
        </dl>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-3 lg:grid-cols-6">
        <Tile label="Stars" value={<span className="inline-flex items-center gap-2"><Star className="size-5 text-signal" />{formatCompact(repo.stars)}</span>} />
        <Tile label="Forks" value={<span className="inline-flex items-center gap-2"><GitFork className="size-5 text-ice" />{formatCompact(repo.forks)}</span>} />
        <Tile label="Builder ratio" value={`${builderRatio(repo.stars, repo.forks).toFixed(1)}%`} hint="Forks ÷ stars" />
        <Tile label="Stars / day" value={formatCompact(repo.stars_per_day)} hint="Lifetime average" />
        <Tile label="24h gain" value={repo.gain_24h === null ? "—" : `${repo.gain_24h >= 0 ? "+" : ""}${repo.gain_24h.toLocaleString("en-US")}`} hint={repo.gain_24h === null ? "Needs a 24h snapshot" : "Measured stars"} />
        <Tile label="Age" value={`${ageDays.toLocaleString("en-US")}d`} hint={`${repo.open_issues.toLocaleString("en-US")} open issues`} />
      </dl>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-2">
        <section>
          <SectionLabel>Star history · stored snapshots</SectionLabel>
          <div className="mt-4"><Sparkline points={repo.snapshots} /></div>
          <p className="mt-2 text-xs text-muted-foreground">{repo.snapshots.length} snapshots held. GitHub does not report when stars happened, so FirstBlip records its own.</p>
        </section>

        <section>
          <SectionLabel>Language breakdown</SectionLabel>
          {langs.length === 0 ? (
            <p className="label-mono mt-4 text-muted-foreground">Not fetched yet.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {langs.map((l) => (
                <li key={l.name} className="grid grid-cols-[7rem_minmax(0,1fr)_3.5rem] items-center gap-3">
                  <span className="truncate font-mono text-sm">{l.name}</span>
                  <span className="h-3 bg-muted"><span className="block h-full bg-signal" style={{ width: `${(l.bytes / Math.max(1, langTotal)) * 100}%` }} /></span>
                  <span className="text-right font-mono text-sm tabular-nums text-muted-foreground">{((l.bytes / Math.max(1, langTotal)) * 100).toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <SectionLabel>The builders behind the code</SectionLabel>
          {contributors.length === 0 ? (
            <p className="label-mono mt-4 text-muted-foreground">Not fetched yet.</p>
          ) : (
            <>
              <ul className="mt-4 grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4">
                {contributors.map((c) => (
                  <li key={c.login} className="bg-background">
                    <a href={`https://github.com/${c.login}`} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 p-3 hover:bg-accent">
                      <img src={`${c.avatar_url}&s=64`} alt="" width={28} height={28} loading="lazy" className="size-7 shrink-0" />
                      <span className="min-w-0">
                        <span className="block truncate font-mono text-xs">{c.login}</span>
                        <span className="label-mono text-muted-foreground">{formatCompact(c.contributions)} commits</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              {topShare !== null ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Top contributor holds {topShare}% of commits among the {contributors.length} most active — {topShare >= 70 ? "a concentrated maintainer base." : "work is spread across several people."}
                </p>
              ) : null}
            </>
          )}
        </section>

        <section>
          <SectionLabel>License triage</SectionLabel>
          <div className="mt-4 border border-border bg-background p-4">
            <p className="font-display text-2xl font-bold">{tier}</p>
            <p className="label-mono mt-1 text-muted-foreground">Declared: {repo.license ?? "none"}</p>
            <p className="mt-3 text-sm text-muted-foreground">First-pass grouping only, not legal advice. Read the license text and check dependency terms.</p>
          </div>

          <div className="mt-8">
            <SectionLabel>README badge</SectionLabel>
            <div className="mt-4 border border-border bg-background p-4">
              <img src={badgePath} alt={`FirstBlip momentum badge for ${repo.full_name}`} height={20} className="h-5" />
              <code className="mt-3 block break-all font-mono text-xs text-muted-foreground">{markdown}</code>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(markdown).then(() => toast("Badge markdown copied"));
                }}
                className="label-mono mt-3 inline-flex items-center gap-2 border border-border px-3 py-1.5 hover:border-signal hover:text-signal"
              >
                <Copy className="size-3.5" /> Copy markdown
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
