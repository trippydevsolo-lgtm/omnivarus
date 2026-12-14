import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useHydrated } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy, Minus, ShieldCheck, Swords } from "lucide-react";
import { toast } from "sonner";

import { CommunitySignals, Discussion, repoRoom } from "@/components/community";
import { RepoLine, SectionLabel, SectorChip, SignalBadge, Velocity, WatchButton } from "@/components/repo-bits";
import { Sparkline } from "@/components/sparkline";
import { repoQuery } from "@/lib/radar.queries";
import { audienceShape, integrityChecks, landmarks, setupReadiness, stagnantSpike, trendingStreak } from "@/lib/dossier";
import { pqGrade } from "@/lib/pq";
import { builderRatio, classifySignal, formatCompact, formatVelocity, licenseTier } from "@/lib/signals";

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

function Panel({ title, note, children, className }: { title: string; note?: string | undefined; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 ${className ?? ""}`}>
      <SectionLabel>{title}</SectionLabel>
      <div className="mt-4">{children}</div>
      {note ? <p className="mt-3 text-xs text-muted-foreground">{note}</p> : null}
    </section>
  );
}

function Flag({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 bg-background p-3">
      {ok ? <Check className="size-4 text-signal" aria-hidden="true" /> : <Minus className="size-4 text-muted-foreground" aria-hidden="true" />}
      <span className="label-mono min-w-0 text-muted-foreground">{label}</span>
      <span className={`label-mono text-right ${ok ? "text-foreground" : "text-muted-foreground"}`}>{value}</span>
    </li>
  );
}

const stamp = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;
const pct = (n: number, total: number) => Math.round((n / Math.max(1, total)) * 100);

function RepoPage() {
  const initial = Route.useLoaderData();
  const { owner, name } = Route.useParams();
  const { data } = useSuspenseQuery({ ...repoQuery(owner, name), initialData: initial });
  const repo = data ?? initial;
  const hydrated = useHydrated();
  // "Now" is the last reading, so the page renders the same on the server and in the browser.
  const now = new Date(repo.fetched_at).getTime();
  const ageDays = Math.max(1, Math.floor((now - new Date(repo.repo_created_at).getTime()) / 86_400_000));
  const daysSincePush = repo.pushed_at ? Math.max(0, Math.floor((now - new Date(repo.pushed_at).getTime()) / 86_400_000)) : null;
  const d = repo.details;
  const root = d?.root ?? [];
  const tier = licenseTier(repo.license);
  const ratio = builderRatio(repo.stars, repo.forks);
  const langs = d?.languages ?? [];
  const langTotal = langs.reduce((s, l) => s + l.bytes, 0);
  const commits7d = d ? d.commits.in7d : null;
  const commits7dText = d ? `${d.commits.in7d}${d.commits.capped7d ? "+" : ""}` : "—";
  const authors = d?.commits.authors ?? [];
  const sampled = d?.commits.sampled ?? 0;
  const topShare = authors[0] ? pct(authors[0].count, sampled) : null;
  const topTwo = authors[0] ? pct(authors[0].count + (authors[1]?.count ?? 0), sampled) : null;
  const checks = integrityChecks({ gain24h: repo.gain_24h, commits7d, stars: repo.stars, forks: repo.forks });
  const passed = checks.filter((c) => c.ok).length;
  const silentSpike = stagnantSpike({ v24h: repo.v24h, v24hMeasured: repo.v24h_measured, v7d: repo.v7d, v7dMeasured: repo.v7d_measured, daysSincePush });
  const setup = setupReadiness(root);
  const marks = landmarks(root);
  const streak = trendingStreak(repo.snapshots);
  const rootBinaries = root.filter((e) => e.type === "file" && /\.(exe|dll|so|dylib|bin|jar|apk|msi)$|\.min\.js$/i.test(e.path));
  const rival = repo.alternatives[0] ?? null;
  const signal = classifySignal(repo);
  const gh = `https://github.com/${repo.full_name}`;
  const firstSnapshot = repo.snapshots[0];
  const lastSnapshot = repo.snapshots[repo.snapshots.length - 1];
  const coverageDays = firstSnapshot && lastSnapshot ? (new Date(lastSnapshot.taken_at).getTime() - new Date(firstSnapshot.taken_at).getTime()) / 86_400_000 : 0;
  const badgePath = `/api/public/badge/${repo.owner}/${repo.name}`;
  const origin = hydrated ? window.location.origin : "";
  const markdown = `[![FirstBlip momentum](${origin}${badgePath})](${origin}/repo/${repo.owner}/${repo.name})`;

  const verdict =
    silentSpike ? "Stars are climbing but the code has gone quiet — look closer before trusting this one."
    : signal === "BREAKOUT" && passed === 3 ? "Breakout with a heartbeat: stars, commits and forks are all moving together."
    : signal === "BREAKOUT" ? "Breakout on stars; not every corroborating signal is in yet."
    : signal === "CLIMBING" ? "Climbing steadily, with room to run."
    : signal === "COOLING" ? "Cooling off: measured stars slipped over the last day."
    : "Holding steady. No unusual movement in the stored readings.";

  const reasons: [string, string][] = [];
  if (daysSincePush !== null && daysSincePush <= 7) reasons.push(["Active development", `Last push ${daysSincePush === 0 ? "today" : `${daysSincePush}d ago`}${d ? `; ${commits7dText} commits in the last 7 days` : ""}.`]);
  if (repo.v24h_measured && repo.v24h >= 1) reasons.push(["Measured star acceleration", `24h velocity ${formatVelocity(repo.v24h, true)} from stored snapshots, not an estimate.`]);
  if (repo.forkGain24h !== null && repo.forkGain24h > 0) reasons.push(["Fork expansion", `+${repo.forkGain24h.toLocaleString("en-US")} net forks in 24h — people are copying the code, not just starring it.`]);
  if (ageDays <= 30) reasons.push(["Fresh launch", `Created ${ageDays}d ago and already at ${formatCompact(repo.stars)} stars.`]);
  if (!repo.v24h_measured) reasons.push(["Velocity still initialising", "≈ values are lifetime-rate estimates until a full snapshot window exists; they describe baseline popularity, not a fresh breakout."]);

  const fight = rival
    ? ([
        ["Total stars", formatCompact(repo.stars), formatCompact(rival.stars), repo.stars > rival.stars, rival.stars > repo.stars],
        ["24h velocity", formatVelocity(repo.v24h, repo.v24h_measured), formatVelocity(rival.v24h, rival.v24h_measured),
          repo.v24h_measured && (!rival.v24h_measured || repo.v24h > rival.v24h), rival.v24h_measured && (!repo.v24h_measured || rival.v24h > repo.v24h)],
        ["Stars / day", formatCompact(repo.stars_per_day), formatCompact(rival.stars_per_day), repo.stars_per_day > rival.stars_per_day, rival.stars_per_day > repo.stars_per_day],
        ["Momentum", repo.momentum.toFixed(1), rival.momentum.toFixed(1), repo.momentum > rival.momentum, rival.momentum > repo.momentum],
        ["License", repo.license ?? "none", rival.license ?? "none", false, false],
      ] as const)
    : [];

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
          <p className="mt-4 max-w-3xl break-words text-muted-foreground">{repo.description ?? "No description provided."}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <SignalBadge repo={repo} />
            <SectorChip sector={repo.sector} />
            {repo.language ? <span className="label-mono text-muted-foreground">{repo.language}</span> : null}
            {repo.archived ? <span className="label-mono text-warn">Archived</span> : null}
            {repo.topics.slice(0, 6).map((t) => (
              <span key={t} className="label-mono text-muted-foreground">#{t}</span>
            ))}
          </div>
          <p className="label-mono mt-4 text-muted-foreground">Last reading {stamp(repo.fetched_at)} · kept on file if GitHub is unreachable</p>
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
          <a href={gh} target="_blank" rel="noreferrer" className="label-mono inline-flex items-center gap-2 bg-signal px-3 py-1.5 font-bold text-primary-foreground">
            GitHub <ArrowUpRight className="size-4" />
          </a>
        </div>
      </div>

      <p className={`mt-8 border-l-4 py-2 pl-4 font-display text-lg font-bold sm:text-2xl ${silentSpike ? "border-warn" : signal === "BREAKOUT" ? "border-hot" : "border-signal"}`}>
        {verdict}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-px border border-border bg-border lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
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

      <dl className="mt-6 grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-4">
        <Tile label="Stars" value={formatCompact(repo.stars)} hint={`${formatCompact(repo.stars_per_day)} / day lifetime`} />
        <Tile label="Forks" value={formatCompact(repo.forks)} hint={`Builder ratio ${ratio.toFixed(1)}%`} />
        <Tile label="24h star gain" value={repo.gain_24h === null ? "—" : `${repo.gain_24h >= 0 ? "+" : ""}${repo.gain_24h.toLocaleString("en-US")}`} hint={repo.gain_24h === null ? "Needs a 24h snapshot" : "Measured"} />
        <Tile label="24h fork gain" value={repo.forkGain24h === null ? "—" : `${repo.forkGain24h >= 0 ? "+" : ""}${repo.forkGain24h.toLocaleString("en-US")}`} hint={repo.forkGain24h === null ? "Needs a 24h snapshot" : "Net change"} />
        <Tile label="Commits / 7d" value={commits7dText} hint="Default branch" />
        <Tile label="Committers / 90d" value={d ? `${authors.length}${authors.length === 8 ? "+" : ""}` : "—"} hint="In the sampled commits" />
        <Tile label="Open issues" value={formatCompact(repo.open_issues)} hint="Includes pull requests" />
        <Tile label="Age" value={`${ageDays.toLocaleString("en-US")}d`} hint={daysSincePush === null ? "Push date unknown" : `Last push ${daysSincePush}d ago`} />
      </dl>

      <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-14 lg:grid-cols-2">
        <Panel
          title="Star telemetry · stored snapshots"
          note={`${repo.snapshots.length} snapshots across ${coverageDays.toFixed(1)} days${lastSnapshot ? `; latest ${stamp(lastSnapshot.taken_at)}` : ""}. Real timestamps only — nothing is filled in between readings.`}
        >
          <Sparkline points={repo.snapshots} />
        </Panel>

        <Panel
          title="Trending streak · last 35 days"
          note="Filled = stars gained that day. Outlined = observed, no gain. Days before tracking began aren't shown."
        >
          <dl className="grid grid-cols-3 gap-px border border-border bg-border">
            <Tile label="Current streak" value={`${streak.streak}d`} />
            <Tile label="Active days" value={streak.activeDays} />
            <Tile label="Observed days" value={streak.observedDays} />
          </dl>
          <ul className="mt-3 flex flex-wrap gap-1" aria-label="Daily star gains">
            {streak.cells.length === 0 ? (
              <li className="label-mono text-muted-foreground">Needs two days of readings.</li>
            ) : (
              streak.cells.map((c) => (
                <li key={c.day} title={`${c.day}: ${c.gain >= 0 ? "+" : ""}${c.gain}`} className={`size-4 border ${c.gain > 0 ? "border-signal bg-signal" : "border-border"}`}>
                  <span className="sr-only">{c.day}: {c.gain} stars</span>
                </li>
              ))
            )}
          </ul>
        </Panel>

        <Panel
          title="Do the stars hold up?"
          note="Low corroboration only means the star gain lacks a commit heartbeat or fork follow-through. It is not evidence of manipulation, quality or security."
        >
          <div className="grid grid-cols-1 gap-px border border-border bg-border sm:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="bg-surface p-4">
              <p className="font-display text-5xl font-black tabular-nums">{passed}<span className="text-2xl text-muted-foreground"> / 3</span></p>
              <p className="label-mono mt-1 text-muted-foreground">Corroborating signals</p>
            </div>
            <ul className="grid gap-px bg-border">
              {checks.map((c) => <Flag key={c.label} ok={c.ok} label={c.label} value={c.value} />)}
            </ul>
          </div>
        </Panel>

        <Panel title="Why stars lie" note="Review rule: measured ≥10% 7-day or ≥5% 24-hour star growth with no pushes for 90+ days. Only root files are checked for binaries.">
          <dl className="grid grid-cols-1 gap-px border border-border bg-border">
            <div className="bg-background p-4">
              <dt className="label-mono text-muted-foreground">Audience · forks ÷ stars {ratio.toFixed(1)}%</dt>
              <dd className="mt-1 font-display text-xl font-bold">{audienceShape(ratio)}</dd>
            </div>
            <div className="bg-background p-4">
              <dt className="label-mono text-muted-foreground">Velocity vs commit heartbeat</dt>
              <dd className={`mt-1 font-display text-xl font-bold ${silentSpike ? "text-warn" : ""}`}>{silentSpike ? "Stars up, code silent" : "Heartbeat OK"}</dd>
            </div>
            <div className="bg-background p-4">
              <dt className="label-mono text-muted-foreground">Root files</dt>
              <dd className={`mt-1 font-display text-xl font-bold ${rootBinaries.length > 0 ? "text-warn" : ""}`}>
                {!d ? "Not read yet" : rootBinaries.length > 0 ? `${rootBinaries.length} binary or minified file${rootBinaries.length > 1 ? "s" : ""}` : "Clean root"}
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Risk & hygiene" note="Read from public metadata. Not a security audit, reliability guarantee or legal opinion.">
          <div className="border border-border bg-background p-4">
            <p className="font-display text-2xl font-bold">{tier}</p>
            <p className="label-mono mt-1 text-muted-foreground">Declared license: {repo.license ?? "none"}</p>
          </div>
          <ul className="mt-px grid gap-px border border-t-0 border-border bg-border">
            <Flag ok={(d?.workflows ?? 0) > 0} label="CI/CD workflows" value={d ? (d.workflows > 0 ? `${d.workflows} found` : "No signal") : "Not read"} />
            <Flag ok={d?.securityPolicy ?? false} label="Security policy" value={d?.securityPolicy ? "Present" : "No signal"} />
            <Flag ok={d?.dependabot ?? false} label="Dependency updates" value={d?.dependabot ? "Configured" : "No signal"} />
            <Flag ok={daysSincePush !== null && daysSincePush <= 30} label="Pushed in 30 days" value={daysSincePush === null ? "Unknown" : `${daysSincePush}d ago`} />
          </ul>
          <Link
            to="/scanner"
            search={{ repo: repo.full_name }}
            className="mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border border-border bg-surface p-4 hover:border-signal"
          >
            <ShieldCheck className="size-6 text-signal" aria-hidden="true" />
            <span className="min-w-0">
              <span className="label-mono block text-muted-foreground">Post-quantum readiness</span>
              <span className="font-display font-bold">{repo.scan ? `${repo.scan.score ?? "—"} · ${pqGrade(repo.scan.score)}` : "Not scanned yet — run a scan"}</span>
            </span>
            <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </Link>
        </Panel>

        <Panel title="Author" note="Other tracked repos are the ones FirstBlip follows, not the owner's full GitHub profile.">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border border-border bg-background p-4">
            {repo.avatar_url ? <img src={`${repo.avatar_url}&s=96`} alt="" width={48} height={48} loading="lazy" className="size-12 shrink-0 border border-border" /> : <span />}
            <div className="min-w-0">
              <a href={`https://github.com/${repo.owner}`} target="_blank" rel="noreferrer" className="block truncate font-display text-xl font-bold hover:text-signal">{repo.owner}</a>
              <p className="label-mono text-muted-foreground">
                {d?.owner ? `${d.owner.type}${d.owner.since ? ` · on GitHub since ${d.owner.since.slice(0, 4)}` : ""}` : "Profile not read"}
              </p>
            </div>
          </div>
          <dl className="mt-px grid grid-cols-2 gap-px border border-t-0 border-border bg-border">
            <Tile label="Other tracked repos" value={repo.ownerRepos.count} />
            <Tile label="Their tracked stars" value={formatCompact(repo.ownerRepos.stars)} />
          </dl>
          <a
            href={`${gh}/issues?q=${encodeURIComponent('is:issue is:open label:"good first issue"')}`}
            target="_blank"
            rel="noreferrer"
            className="label-mono mt-4 inline-flex items-center gap-2 border border-border px-3 py-2 hover:border-signal hover:text-signal"
          >
            Good first issues <ArrowUpRight className="size-3.5" />
          </a>
        </Panel>

        <Panel
          title="Maintainer concentration · 90 days"
          note={d ? `${sampled} sampled commits (the latest 100 at most), bots included. Concentration isn't proof of ownership or fragility.` : undefined}
        >
          {authors.length === 0 ? (
            <p className="label-mono text-muted-foreground">{d ? "No commits on the default branch in 90 days." : "Not read yet."}</p>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-px border border-border bg-border">
                <Tile label="Top author" value={`${topShare}%`} />
                <Tile label="Top two" value={`${topTwo}%`} />
              </dl>
              <ul className="mt-3 space-y-2">
                {authors.slice(0, 6).map((a) => (
                  <li key={a.login} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3rem] items-center gap-3">
                    <span className="truncate font-mono text-sm">{a.login}</span>
                    <span className="h-3 bg-muted"><span className="block h-full bg-ice" style={{ width: `${pct(a.count, sampled)}%` }} /></span>
                    <span className="text-right font-mono text-sm tabular-nums text-muted-foreground">{pct(a.count, sampled)}%</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel title="Architecture x-ray · root of default branch" note="Missing landmarks are only missing at the root; subfolders aren't scanned.">
          {langs.length === 0 ? (
            <p className="label-mono text-muted-foreground">Languages not read yet.</p>
          ) : (
            <ul className="space-y-2">
              {langs.map((l) => (
                <li key={l.name} className="grid grid-cols-[7rem_minmax(0,1fr)_3.5rem] items-center gap-3">
                  <span className="truncate font-mono text-sm">{l.name}</span>
                  <span className="h-3 bg-muted"><span className="block h-full bg-signal" style={{ width: `${(l.bytes / Math.max(1, langTotal)) * 100}%` }} /></span>
                  <span className="text-right font-mono text-sm tabular-nums text-muted-foreground">{((l.bytes / Math.max(1, langTotal)) * 100).toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-5 flex flex-wrap gap-1">
            {marks.map((m) =>
              m.path ? (
                <li key={m.label}>
                  <a href={`${gh}/tree/HEAD/${encodeURIComponent(m.path)}`} target="_blank" rel="noreferrer" className="label-mono inline-block border border-signal px-2 py-1 text-signal hover:bg-signal hover:text-primary-foreground">{m.label}</a>
                </li>
              ) : (
                <li key={m.label} className="label-mono border border-dashed border-border px-2 py-1 text-muted-foreground">{m.label} · none</li>
              ),
            )}
          </ul>
          {root.length > 0 ? (
            <ul className="mt-4 grid max-h-48 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto border border-border bg-surface p-3 sm:grid-cols-3">
              {root.map((e) => (
                <li key={e.path} className={`truncate font-mono text-xs ${e.type === "dir" ? "text-ice" : "text-muted-foreground"}`}>{e.path}{e.type === "dir" ? "/" : ""}</li>
              ))}
            </ul>
          ) : null}
        </Panel>

        <Panel title="Quick launch" note="Commands are generated from root files — not tested runs. Read the project's own instructions before running anything.">
          <div className="grid grid-cols-2 gap-px border border-border bg-border">
            <Tile label={setup.label} value={setup.time} hint="Estimated time to first run" />
            <Tile label="Detected" value={<span className="break-all font-mono text-base">{setup.detected}</span>} />
          </div>
          <pre className="mt-3 overflow-x-auto border border-border bg-surface p-4 font-mono text-xs leading-6">
            <code>
              <span className="text-muted-foreground">$ </span>git clone {gh}.git{"\n"}
              {setup.build ? <><span className="text-muted-foreground">$ </span>cd {repo.name} && {setup.build}{"\n"}</> : null}
              {setup.run ? <><span className="text-muted-foreground">$ </span>{setup.run}</> : null}
            </code>
          </pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`https://github.dev/${repo.full_name}`} target="_blank" rel="noreferrer" className="label-mono border border-border px-3 py-2 hover:border-signal hover:text-signal">Open in github.dev</a>
            <a href={`https://codespaces.new/${repo.full_name}`} target="_blank" rel="noreferrer" className="label-mono border border-border px-3 py-2 hover:border-signal hover:text-signal">Open in Codespaces</a>
          </div>
        </Panel>

        <Panel title="Why it's on the radar" note="Worked out from public metadata and stored readings — a reading aid, not an endorsement.">
          {reasons.length === 0 ? (
            <p className="label-mono text-muted-foreground">Nothing unusual right now: this one is in the catalogue on its lifetime numbers.</p>
          ) : (
            <ul className="divide-y divide-border border border-border">
              {reasons.map(([title, text]) => (
                <li key={title} className="bg-background p-4">
                  <p className="label-mono text-signal">{title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {rival ? (
          <Panel title="Fight card · vs top sector rival" note="Rival = the repo in the same sector with the most stars per day. ≈ estimates never win a row.">
            <div className="relative overflow-x-auto border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="label-mono text-muted-foreground">
                    <th className="p-3 text-left font-normal">Metric</th>
                    <th className="max-w-32 truncate p-3 text-right font-normal">{repo.name}</th>
                    <th className="max-w-32 truncate p-3 text-right font-normal">{rival.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {fight.map(([label, mine, theirs, iWin, theyWin]) => (
                    <tr key={label} className="bg-background">
                      <th scope="row" className="label-mono p-3 text-left font-normal text-muted-foreground">{label}</th>
                      <td className={`p-3 text-right font-mono tabular-nums ${iWin ? "font-bold text-signal" : ""}`}>{mine}</td>
                      <td className={`p-3 text-right font-mono tabular-nums ${theyWin ? "font-bold text-hot" : ""}`}>{theirs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to="/compare" search={{ a: repo.full_name, b: rival.full_name }} className="label-mono border border-border px-3 py-2 hover:border-hot hover:text-hot">Open full compare</Link>
              <Link to="/repo/$owner/$name" params={{ owner: rival.owner, name: rival.name }} className="label-mono border border-border px-3 py-2 hover:border-signal hover:text-signal">Rival dossier</Link>
            </div>
          </Panel>
        ) : null}

        {repo.alternatives.length > 0 ? (
          <Panel title={`Trending alternatives · ${repo.sector ?? "same sector"}`}>
            <div className="border border-border">
              {repo.alternatives.map((r) => <RepoLine key={r.id} repo={r} />)}
            </div>
          </Panel>
        ) : null}

        <Panel title="README badge" note="Shows the stored momentum reading; a badge request never calls GitHub.">
          <div className="border border-border bg-background p-4">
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
        </Panel>
      </div>

      <div className="mt-16 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <CommunitySignals fullName={repo.full_name} />
        <Discussion room={repoRoom(repo.full_name)} title="Discussion" intro={`Using ${repo.name}? Share what you've found: wins, gotchas, alternatives.`} />
      </div>
    </div>
  );
}
