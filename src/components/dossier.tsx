// One repo's dossier: the overview at /repo/<owner>/<name> and one page per section at
// /repo/<owner>/<name>/<tab>, sharing the header and the tab strip.
import { dossierSummary } from "@/lib/dossier-summary";
import { authorLabel, isRealLogin } from "@/lib/people";
import { AdultDossierGate, AdultTag } from "@/components/adult-gate";
import { isAdult } from "@/lib/adult";
import { useAdultOk } from "@/lib/adult-consent";
import { CompareButton } from "@/components/compare-tray";
import { dossierShareText, ShareRow } from "@/components/share-row";
import { repoPath } from "@/lib/feeds";
import { recordRecent } from "@/hooks/use-recent";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Check, ChevronDown, Copy, Minus, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { TRUST_JUMP_OFFSET, TrustJumpRow } from "@/components/trust-jumps";
import { readingStale } from "@/lib/freshness";
import { toast } from "sonner";

import { CommunitySignals, Discussion, repoRoom } from "@/components/community";
import { GuardBanner, NotFeaturedNote, ReportRepo } from "@/components/guard-banner";
import { publicFindings } from "@/lib/guard";
import {
  Bars,
  Breadcrumbs,
  DocsLink,
  Panel,
  StateBox,
  SwipeRow,
  T,
  Tile,
  TileGrid,
} from "@/components/kit";
import { dedupeTags } from "@/lib/tags";
import {
  OursTag,
  RepoLine,
  SectorChip,
  Momentum,
  SignalBadge,
  Velocity,
  WatchButton,
} from "@/components/repo-bits";
import { EarlyPanel } from "@/components/early-panel";
import { EmbedPanel } from "@/components/embed-panel";
import {
  AgentReadyPanel,
  CopyCommand,
  RegistryInstall,
  SizePanel,
  TestsChip,
} from "@/components/code-facts";
import { launchScript } from "@/lib/code-facts";
import { StarChart } from "@/components/star-chart";
import { GrowthPhaseLine } from "@/components/growth-phase";
import { PageTabs } from "@/components/page-tabs";
import { hashId } from "@/lib/fold";
import { PeopleSafetyPanels } from "@/components/people-safety";
import { basicChecks } from "@/lib/basic-checks";
import { TranslateControl } from "@/components/translate-control";
import { authorEnglish } from "@/lib/author-english";
import { repoQuery, type RepoFull } from "@/lib/radar.queries";
import {
  anomalies,
  audienceShape,
  integrityChecks,
  landmarks,
  setupReadiness,
  stagnantSpike,
  trendingStreak,
} from "@/lib/dossier";
import { earlyView, whyRising, type Facts, type Parts } from "@/lib/early";
import { EvidenceHistory } from "@/components/evidence-history";
import { firstReading, sourceLabel } from "@/lib/found-at";
import { pqGrade, scanGrade } from "@/lib/pq";
import {
  builderRatio,
  classifySignal,
  formatMomentum,
  formatVelocity,
  creativeCommonsNote,
  licenseLabel,
  licenseTier,
} from "@/lib/signals";
import { SITE_ORIGIN } from "@/lib/feeds";

import { AdoptPanel, ContributePanel, PullsIssuesPanel } from "@/components/upkeep-panels";
import { leansOnOne } from "@/lib/upkeep";
import { msg, useI18n, useT, useNum } from "@/i18n";
function Flag({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-3">
      {ok ? (
        <Check className="size-4 text-signal" aria-hidden="true" />
      ) : (
        <Minus className="size-4 text-muted-foreground" aria-hidden="true" />
      )}
      <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="label-mono text-muted-foreground">{label}</span>
        <span className={`label-mono ${ok ? "text-foreground" : "text-muted-foreground"}`}>
          {value}
        </span>
      </span>
    </li>
  );
}

const stamp = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;
const pct = (n: number, total: number) => Math.round((n / Math.max(1, total)) * 100);

import { DOSSIER_TABS, dossierTo, type DossierTab } from "@/lib/dossier-tabs";

/** Ids inside a section that old links point at (e.g. /repo/o/n#discussion), by the tab holding them. */
const INNER: Record<string, DossierTab> = {
  discussion: "community",
  embeds: "code",
  // The safety panels moved from People & risk to Trust & security.
  ...Object.fromEntries(
    ["deps", "infra", "cpp", "mobile", "models", "contracts", "agent", "identity"].map((id) => [
      `panel-${id}`,
      "trust" as const,
    ]),
  ),
};

/** Old links such as /repo/o/n#trust pointed at a fold on one long page: forward them. */
function useForwardOldAnchors(owner: string, name: string, tab: DossierTab) {
  const navigate = useNavigate();
  useEffect(() => {
    const check = () => {
      const id = hashId(window.location.hash);
      if (!id) return;
      const target = DOSSIER_TABS.some(([t]) => t === id) ? (id as DossierTab) : INNER[id];
      if (!target || target === tab) return;
      const inner = INNER[id] ? id : undefined;
      void navigate({ ...dossierTo(owner, name, target, inner), replace: true });
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [owner, name, tab, navigate]);
}

/** A dossier section. Each one is its own page now, so it shows only on its tab, unfolded. */
function Group({
  id,
  tab,
  title,
  hint,
  children,
}: {
  id: DossierTab;
  tab: DossierTab;
  title: string;
  hint: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  if (id !== tab) return null;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      className="mt-8 scroll-mt-[calc(var(--header-h)+4rem)] pb-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b border-border pb-3">
        <h2 id={`${id}-h`} className="display-md uppercase">
          {title}
        </h2>
        <span className="label-mono text-muted-foreground">{hint}</span>
      </div>
      <div className="pt-6">{children}</div>
    </section>
  );
}

/** One fact in the at-a-glance strip; jumps to the section that explains it. */
function Glance({
  owner,
  name,
  tab,
  label,
  value,
  hint,
  tone,
}: {
  owner: string;
  name: string;
  tab: DossierTab;
  label: string;
  value: React.ReactNode;
  hint: string;
  tone?: "signal" | "warn" | "muted" | undefined;
}) {
  const color =
    tone === "warn"
      ? "text-warn"
      : tone === "signal"
        ? "text-signal"
        : tone === "muted"
          ? "text-muted-foreground"
          : "";
  return (
    <li className="min-w-0">
      <Link
        {...dossierTo(owner, name, tab)}
        className="group block h-full p-4 transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5"
      >
        <span className="label-mono block text-muted-foreground group-hover:text-signal">
          {label}
        </span>
        <span
          className={`num-display mt-1 block text-lg leading-tight [overflow-wrap:anywhere] sm:text-xl 2xl:text-2xl ${color}`}
        >
          {value}
        </span>
        <span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">{hint}</span>
      </Link>
    </li>
  );
}

export function Dossier({
  initial,
  owner,
  name,
  tab,
}: {
  initial: RepoFull;
  owner: string;
  name: string;
  tab: DossierTab;
}) {
  const num = useNum();
  const tr = useT();
  const { locale } = useI18n();
  const adultOk = useAdultOk();
  useForwardOldAnchors(owner, name, tab);
  const { data } = useSuspenseQuery({ ...repoQuery(owner, name), initialData: initial });
  const repo = data ?? initial;
  // English the author already wrote beside another script: shown as typed, and in English the
  // page then skips the automatic machine translation (the button stays).
  const ownEnglish = authorEnglish(repo.description);
  // "Now" is the last reading, so the page renders the same on the server and in the browser.
  const now = new Date(repo.fetched_at).getTime();
  // The real clock, read after hydration so the server and browser render the same first frame.
  const [clock, setClock] = useState(0);
  useEffect(() => setClock(Date.now()), [repo.fetched_at]);
  const stale = clock > 0 && readingStale(repo.fetched_at, clock);
  // On a sub-page, phones fold the header's extras (topics, reading line, share, actions) behind
  // one button, so the tab's own content starts on the first screen. Wider screens show them all.
  const sub = tab !== "signal";
  const [more, setMore] = useState(false);
  const fold = sub && !more ? "max-sm:hidden" : "";
  const ageDays = Math.max(
    1,
    Math.floor((now - new Date(repo.repo_created_at).getTime()) / 86_400_000),
  );
  const daysSincePush = repo.pushed_at
    ? Math.max(0, Math.floor((now - new Date(repo.pushed_at).getTime()) / 86_400_000))
    : null;
  const d = repo.details;
  const root = d?.root ?? [];
  // GitHub's own answer wins; a name read from the file only fills in for NOASSERTION.
  const detected = repo.license === "NOASSERTION" ? (d?.licenseDetected ?? []) : [];
  const tier = detected.length === 1 ? licenseTier(detected[0]) : licenseTier(repo.license);
  const ccNote = creativeCommonsNote(detected.length === 1 ? detected[0] : repo.license);
  const glanceEarly = earlyView(repo);
  const ratio = builderRatio(repo.stars, repo.forks);
  const langs = d?.languages ?? [];
  const langTotal = langs.reduce((s, l) => s + l.bytes, 0);
  const commits7d = d ? d.commits.in7d : null;
  const commits7dText = d ? `${d.commits.in7d}${d.commits.capped7d ? "+" : ""}` : "—";
  const authors = d?.commits.authors ?? [];
  const sampled = d?.commits.sampled ?? 0;
  const topShare = authors[0] ? pct(authors[0].count, sampled) : null;
  const oneAuthor = leansOnOne(authors, sampled);
  const topTwo = authors[0] ? pct(authors[0].count + (authors[1]?.count ?? 0), sampled) : null;
  const checks = integrityChecks({
    gain24h: repo.gain_24h,
    commits7d,
    stars: repo.stars,
    forks: repo.forks,
  });
  const passed = checks.filter((c) => c.ok).length;
  const silentSpike = stagnantSpike({
    v24h: repo.v24h,
    v24hMeasured: repo.v24h_measured,
    v7d: repo.v7d,
    v7dMeasured: repo.v7d_measured,
    daysSincePush,
  });
  const setup = setupReadiness(root);
  const marks = landmarks(root);
  const streak = trendingStreak(repo.snapshots);
  const rootBinaries = root.filter(
    (e) => e.type === "file" && /\.(exe|dll|so|dylib|bin|jar|apk|msi)$|\.min\.js$/i.test(e.path),
  );
  const rival = repo.alternatives[0] ?? null;
  const signal = classifySignal(repo);
  const gh = `https://github.com/${repo.full_name}`;
  const firstSnapshot = repo.snapshots[0];
  const lastSnapshot = repo.snapshots[repo.snapshots.length - 1];
  const coverageDays =
    firstSnapshot && lastSnapshot
      ? (new Date(lastSnapshot.taken_at).getTime() - new Date(firstSnapshot.taken_at).getTime()) /
        86_400_000
      : 0;
  useEffect(() => recordRecent(repo.full_name), [repo.full_name]);
  const flags = anomalies({
    stars: repo.stars,
    forks: repo.forks,
    ageDays,
    v24h: repo.v24h,
    v24hMeasured: repo.v24h_measured,
    v7d: repo.v7d,
    v7dMeasured: repo.v7d_measured,
    gain24h: repo.gain_24h,
    forkGain24h: repo.forkGain24h,
    commits7d,
    daysSincePush,
  });

  const verdict = silentSpike
    ? tr("Stars are climbing but the code has gone quiet — look closer before trusting this one.")
    : signal === "BREAKOUT" && passed === 3
      ? tr("Breakout with a heartbeat: stars, commits and forks are all moving together.")
      : signal === "BREAKOUT"
        ? tr("Breakout on stars; not every corroborating signal is in yet.")
        : signal === "CLIMBING"
          ? tr("Climbing steadily, with room to run.")
          : signal === "COOLING"
            ? tr("Cooling off: measured stars slipped over the last day.")
            : tr("Holding steady. No unusual movement in the stored readings.");

  const reasons: [string, string][] = [];
  if (daysSincePush !== null && daysSincePush <= 7)
    reasons.push([
      msg("Active development"),
      (daysSincePush === 0
        ? tr("Last push today")
        : tr("Last push {days}d ago", { days: daysSincePush })) +
        (d ? tr("; {commits} commits in the last 7 days", { commits: commits7dText }) : "") +
        ".",
    ]);
  if (repo.v24h_measured && repo.v24h >= 1)
    reasons.push([
      msg("Measured star acceleration"),
      tr("24h velocity {v24h} from stored snapshots, not an estimate.", {
        v24h: formatVelocity(repo.v24h, true),
      }),
    ]);
  if (repo.forkGain24h !== null && repo.forkGain24h > 0)
    reasons.push([
      msg("Fork expansion"),
      tr("+{forkGain24h} net forks in 24h — people are copying the code, not just starring it.", {
        forkGain24h: num(repo.forkGain24h),
      }),
    ]);
  if (ageDays <= 30)
    reasons.push([
      msg("Fresh launch"),
      tr("Created {ageDays}d ago and already at {stars} stars.", {
        ageDays,
        stars: num(repo.stars),
      }),
    ]);
  if (!repo.v24h_measured)
    reasons.push([
      msg("Velocity still initialising"),
      tr(
        "≈ values are lifetime-rate estimates until a full snapshot window exists; they describe baseline popularity, not a fresh breakout.",
      ),
    ]);

  const early = repo.early_parts as { p?: Parts; f?: Facts } | null;
  // The stored reading can be days old; the live commit count from this dossier wins when we have one,
  // so "The code is moving" never contradicts the Commits / 7d tile.
  const liveFacts = early?.f && commits7d !== null ? { ...early.f, commits7d } : (early?.f ?? null);
  const liveParts =
    early?.p && commits7d !== null && commits7d === 0
      ? { ...early.p, heartbeat: 0 }
      : (early?.p ?? null);
  const rising = whyRising(liveFacts, liveParts, tr);
  // The readings explain the rise; the older notes only add what they don't already cover.
  const why =
    rising.length > 0
      ? [
          ...rising.map((r) => [r.title, r.text] as [string, string]),
          ...reasons.filter(([t]) => t === "Fresh launch" || t === "Velocity still initialising"),
        ]
      : reasons;
  const about = d?.readme ?? repo.description;

  const fight = rival
    ? ([
        [
          "Total stars",
          num(repo.stars),
          num(rival.stars),
          repo.stars > rival.stars,
          rival.stars > repo.stars,
        ],
        [
          "24h velocity",
          formatVelocity(repo.v24h, repo.v24h_measured),
          formatVelocity(rival.v24h, rival.v24h_measured),
          repo.v24h_measured && (!rival.v24h_measured || repo.v24h > rival.v24h),
          rival.v24h_measured && (!repo.v24h_measured || rival.v24h > repo.v24h),
        ],
        [
          "Stars / day",
          num(Math.round(repo.stars_per_day)),
          num(Math.round(rival.stars_per_day)),
          repo.stars_per_day > rival.stars_per_day,
          rival.stars_per_day > repo.stars_per_day,
        ],
        [
          "Momentum score",
          formatMomentum(repo) ?? "warming up",
          formatMomentum(rival) ?? "warming up",
          formatMomentum(repo) !== null &&
            (formatMomentum(rival) === null || repo.momentum > rival.momentum),
          formatMomentum(rival) !== null &&
            (formatMomentum(repo) === null || rival.momentum > repo.momentum),
        ],
        ["License", repo.license ?? "none", rival.license ?? "none", false, false],
      ] as const)
    : [];
  const tags = dedupeTags(repo.sector, repo.language, repo.topics);

  // Adult repos: a one-time 18+ notice before the dossier shows (a notice, not age verification).
  if (isAdult(repo) && !(adultOk.ready && adultOk.ok))
    return (
      <div className="mx-auto max-w-[100rem] px-4 py-10 sm:px-6">
        <Breadcrumbs>
          <Link to="/">{tr("Radar")}</Link>
          <Link to="/screener">{tr("Screener")}</Link>
          <span>{repo.name}</span>
        </Breadcrumbs>
        <h1 className="display-lg min-w-0 break-words">
          <span className="text-muted-foreground">{repo.owner}/</span>
          <wbr />
          {repo.name} <AdultTag repo={repo} className="align-middle" />
        </h1>
        <AdultDossierGate repo={repo}>{null}</AdultDossierGate>
      </div>
    );

  return (
    <div
      className={cn("mx-auto max-w-[100rem] px-4 sm:px-6", sub ? "pt-5 pb-10 sm:py-10" : "py-10")}
    >
      <Breadcrumbs>
        <Link to="/">{tr("Radar")}</Link>
        {repo.sector ? (
          <Link to="/sector/$name" params={{ name: repo.sector }}>
            {repo.sector}
          </Link>
        ) : (
          <Link to="/screener">{tr("Screener")}</Link>
        )}
        <Link to="/author/$login" params={{ login: repo.owner }}>
          {repo.owner}
        </Link>
        <span>{repo.name}</span>
      </Breadcrumbs>

      <GuardBanner flags={repo.flag_reasons} />
      {repo.not_featured ? <NotFeaturedNote /> : null}

      {/* Wide card: who and what on top, the reading and the actions in the footer bar. */}
      <section data-testid="dossier-head" aria-label={repo.full_name} className="card card-wide">
        <div className="min-w-0 px-4 pt-5 pb-4 sm:px-6 sm:pt-6">
          <div className="flex min-w-0 items-center gap-4">
            {repo.avatar_url ? (
              <img
                src={`${repo.avatar_url}&s=128`}
                alt=""
                width={56}
                height={56}
                className={cn("avatar shrink-0", sub ? "size-10 sm:size-14" : "size-14")}
              />
            ) : null}
            <h1 className="display-lg min-w-0 break-words">
              <span className="text-muted-foreground">{repo.owner}/</span>
              <wbr />
              {repo.name}
            </h1>
            <OursTag owner={repo.owner} name={repo.name} />
            <AdultTag repo={repo} />
          </div>
          {tab === "signal" ? (
            <p dir="auto" className="mt-4 max-w-3xl break-words text-muted-foreground">
              {repo.description ?? tr("No description provided.")}
            </p>
          ) : null}
          {tab === "signal" && ownEnglish ? (
            <div
              data-testid="author-english"
              className="mt-2 max-w-3xl border-l-2 border-border pl-3"
            >
              <p className="label-mono text-muted-foreground">
                {tr("The author's own English, as written")}
              </p>
              <p lang="en" dir="ltr" className="mt-1 break-words text-sm text-foreground">
                {ownEnglish}
              </p>
            </div>
          ) : null}
          {tab === "signal" && repo.description ? (
            <TranslateControl
              text={repo.description}
              what={tr("the description")}
              auto={!(ownEnglish && locale === "en")}
            />
          ) : null}
          {tab === "signal" ? (
            <p data-testid="dossier-summary" className="mt-3 max-w-3xl text-sm text-foreground/90">
              {dossierSummary(repo, tr, num)}
            </p>
          ) : null}
          <div
            className={cn(
              "flex flex-wrap items-center gap-x-4 gap-y-2",
              sub ? "mt-3 sm:mt-4" : "mt-4",
            )}
          >
            <SignalBadge repo={repo} />
            <SectorChip sector={repo.sector} />
            {tags.language ? (
              <span className={cn("label-mono text-muted-foreground", fold)}>{tags.language}</span>
            ) : null}
            {repo.archived ? <span className="label-mono text-warn">{tr("Archived")}</span> : null}
            {tags.topics.map((t) => (
              <span key={t} className={cn("label-mono text-muted-foreground", fold)}>
                #{t}
              </span>
            ))}
            {sub ? (
              <button
                type="button"
                aria-expanded={more}
                aria-controls="dossier-head-more dossier-head-actions"
                onClick={() => setMore((m) => !m)}
                className="label-mono inline-flex min-h-11 items-center gap-1.5 border border-border px-3 text-muted-foreground hover:border-signal hover:text-signal sm:hidden"
              >
                {more ? tr("Fewer details") : tr("Details and actions")}
                <ChevronDown
                  className={cn("size-4 transition-transform", more && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
            ) : null}
          </div>
          <div id="dossier-head-more" className={fold}>
            <FoundLine repo={repo} />
            {/* Flagged, adult and not-featured repos get no share row: Omnivarus doesn't help spread them. */}
            {!repo.flagged &&
            repo.flag_reasons.length === 0 &&
            !isAdult(repo) &&
            !repo.not_featured ? (
              <div className="mt-4">
                <ShareRow
                  url={`${SITE_ORIGIN}${repoPath(repo.full_name)}`}
                  title={`${repo.full_name} on Omnivarus`}
                  xText={dossierShareText(repo.full_name)}
                />
              </div>
            ) : null}
            {repo.formerNames.length > 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {tr("Moved on GitHub. Formerly")}{" "}
                <span className="break-all font-mono text-foreground">
                  {repo.formerNames.join(", ")}
                </span>
                {tr("; old links and saved names lead here.")} <DocsLink to="moved-repos" />
              </p>
            ) : null}
          </div>
        </div>
        <div className={cn("card-foot flex-wrap px-4 py-3 sm:px-6", stale ? "" : fold)}>
          {/* A stale reading stays in sight even when the rest is folded away. */}
          <p
            className={cn(
              "label-mono min-w-0",
              stale ? "text-warn" : cn("text-muted-foreground", fold),
            )}
          >
            {tr("Last reading")} {stamp(repo.fetched_at)}{" "}
            {stale
              ? tr(
                  "· older than usual: readings normally come hourly, so these numbers may be out of date",
                )
              : tr("· kept on file if GitHub is unreachable")}
          </p>
          <div id="dossier-head-actions" className={cn("flex flex-wrap items-center gap-2", fold)}>
            <WatchButton fullName={repo.full_name} withLabel />
            <CompareButton fullName={repo.full_name} withLabel />
            <a href={gh} target="_blank" rel="noreferrer" className="btn-cut min-h-11">
              {tr("GitHub")} <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
            <ReportRepo
              repoId={repo.id}
              fullName={repo.full_name}
              flagged={repo.flag_reasons.length > 0}
            />
          </div>
        </div>
      </section>

      {tab === "signal" ? (
        <p
          className={`mt-8 border-l-4 py-2 pl-4 font-display text-lg font-bold sm:text-2xl ${silentSpike ? "border-warn" : signal === "BREAKOUT" ? "border-hot" : "border-signal"}`}
        >
          {verdict}
        </p>
      ) : null}

      {/* At a glance: the six things people check first, each a link to its page */}
      {tab === "signal" ? (
        <section aria-labelledby="glance-h" className="mt-8">
          <h2 id="glance-h" className="sr-only">
            {tr("At a glance")}
          </h2>
          <ul className="card grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 [&>li]:shadow-[-1px_-1px_0_0_var(--border)]">
            <Glance
              owner={repo.owner}
              name={repo.name}
              tab="signal"
              label={tr("Stars")}
              value={num(repo.stars)}
              hint={
                repo.gain_24h === null
                  ? tr("24h gain warming up")
                  : `${repo.gain_24h >= 0 ? "+" : ""}${num(repo.gain_24h)} in 24h (measured)`
              }
            />
            <Glance
              owner={repo.owner}
              name={repo.name}
              tab="signal"
              label={tr("Early Signal")}
              {...(glanceEarly.state === "ready"
                ? {
                    value: glanceEarly.score.toFixed(0),
                    hint: `${glanceEarly.band} · confidence ${glanceEarly.confidence.toFixed(0)}`,
                    tone: glanceEarly.band === "Strong" ? ("signal" as const) : undefined,
                  }
                : glanceEarly.state === "thin"
                  ? {
                      value: "—",
                      hint: tr("Not enough evidence yet"),
                      tone: "muted" as const,
                    }
                  : {
                      value: "Warming",
                      hint: tr("Day {day} of 7 of readings", { day: glanceEarly.day + 1 }),
                      tone: "muted" as const,
                    })}
            />
            <Glance
              owner={repo.owner}
              name={repo.name}
              tab="signal"
              label={tr("Activity")}
              value={
                daysSincePush === null
                  ? "—"
                  : daysSincePush === 0
                    ? "Today"
                    : `${daysSincePush}d ago`
              }
              hint={tr("Last push · {commits7dText} commits in 7d", { commits7dText })}
            />
            <Glance
              owner={repo.owner}
              name={repo.name}
              tab="trust"
              label={tr("Safety")}
              value={
                repo.flagged ? "Flagged" : repo.flag_reasons.length > 0 ? "Review" : "No warnings"
              }
              hint={
                repo.flagged
                  ? tr("Hidden from lists, see warning")
                  : repo.flag_reasons.length > 0
                    ? tr("Needs review, see warning")
                    : tr("Wording and activity checks only")
              }
              tone={repo.flagged || repo.flag_reasons.length > 0 ? "warn" : undefined}
            />
            <Glance
              owner={repo.owner}
              name={repo.name}
              tab="people"
              label={tr("License")}
              value={tier}
              hint={licenseLabel(repo.license)}
              tone={tier === "Unspecified" ? "muted" : undefined}
            />
            <Glance
              owner={repo.owner}
              name={repo.name}
              tab="people"
              label={tr("Q-Day readiness")}
              value={
                !repo.scan
                  ? "Not scanned"
                  : repo.scan.codeSearched === false
                    ? "Partly unavailable"
                    : repo.scan.score === null
                      ? "No PKC found"
                      : pqGrade(repo.scan.score)
              }
              hint={
                !repo.scan
                  ? tr("Run a scan below")
                  : repo.scan.codeSearched === false
                    ? tr("Partly unavailable")
                    : repo.scan.score === null
                      ? tr("No public-key crypto detected")
                      : tr("Score {score}", { score: repo.scan.score })
              }
              tone={repo.scan ? undefined : "muted"}
            />
          </ul>
        </section>
      ) : null}

      <PageTabs
        label={tr("Dossier pages")}
        tabs={DOSSIER_TABS.map(([id, label]) => ({
          id,
          label: tr(label),
          ...dossierTo(repo.owner, repo.name, id),
        }))}
        current={tab}
        className={sub ? "mt-5 sm:mt-8" : "mt-8"}
      />

      <Group tab={tab} id="signal" title={tr("Signal")} hint={tr("How fast, and for how long")}>
        <AdoptPanel
          owner={repo.owner}
          name={repo.name}
          archived={repo.archived}
          daysSincePush={daysSincePush}
          commits90={d ? sampled : null}
          tier={tier}
          license={detected.length === 1 ? (detected[0] ?? null) : repo.license}
          flagged={repo.flagged}
          review={repo.flag_reasons.length > 0}
        />
        <div className="card mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="flex flex-col px-6 pb-6 shadow-[-1px_-1px_0_0_var(--border)]">
            {/* Notched status tab on the card's top edge; magenta only when the repo is in Breakout. */}
            <p className="card-tab -ml-6" data-tone={signal === "BREAKOUT" ? "hot" : undefined}>
              {tr("Momentum score")}
              {signal === "BREAKOUT" ? <span aria-hidden="true">·</span> : null}
              {signal === "BREAKOUT" ? tr("Breakout") : null}
            </p>
            <p className="num-display mt-4 text-6xl sm:text-7xl">
              <Momentum repo={repo} />
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              {tr("3·v₁ₕ + 1.5·v₂₄ₕ + 0.5·v₇d. Not a percentage and not advice.")}
            </p>
          </div>
          <dl className="grid grid-cols-3">
            {(
              [
                ["1H velocity", repo.v1h, repo.v1h_measured],
                ["24H velocity", repo.v24h, repo.v24h_measured],
                ["7D velocity", repo.v7d, repo.v7d_measured],
              ] as const
            ).map(([label, v, m]) => (
              <div key={label} className="p-4 sm:p-6 shadow-[-1px_-1px_0_0_var(--border)]">
                <dt className="label-mono text-muted-foreground">{label}</dt>
                <dd className="mt-2 text-lg sm:text-3xl">
                  <Velocity value={v} measured={m} />
                </dd>
                <dd className="label-mono mt-2 text-muted-foreground">
                  {m ? tr("Measured") : tr("≈ Estimate")}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <TileGrid card className="mt-6 grid-cols-2 md:grid-cols-4">
          <Tile
            label={tr("Stars")}
            value={num(repo.stars)}
            hint={tr("{starsPerDay} / day lifetime", {
              starsPerDay: num(Math.round(repo.stars_per_day)),
            })}
          />
          <Tile
            label={tr("Forks")}
            info="builderRatio"
            value={num(repo.forks)}
            hint={tr("Builder ratio {ratio}%", { ratio: ratio.toFixed(1) })}
          />
          <Tile
            label={tr("24h star gain")}
            pending={repo.gain_24h === null}
            value={
              repo.gain_24h === null
                ? null
                : `${repo.gain_24h >= 0 ? "+" : ""}${num(repo.gain_24h)}`
            }
            hint={repo.gain_24h === null ? tr("Needs a 24h snapshot") : tr("Measured")}
          />
          <Tile
            label={tr("24h fork gain")}
            pending={repo.forkGain24h === null}
            value={
              repo.forkGain24h === null
                ? null
                : `${repo.forkGain24h >= 0 ? "+" : ""}${num(repo.forkGain24h)}`
            }
            hint={repo.forkGain24h === null ? tr("Needs a 24h snapshot") : tr("Net change")}
          />
          <Tile label={tr("Commits / 7d")} value={commits7dText} hint={tr("Default branch")} />
          <Tile
            label={tr("Committers / 90d")}
            value={d ? `${authors.length}${authors.length === 8 ? "+" : ""}` : "—"}
            hint={tr("In the sampled commits")}
          />
          <Tile
            label={tr("Open issues")}
            value={num(repo.open_issues)}
            hint={tr("Includes pull requests")}
          />
          <Tile
            label={tr("Age")}
            value={`${num(ageDays)}d`}
            hint={
              daysSincePush === null
                ? tr("Push date unknown")
                : tr("Last push {daysSincePush}d ago", { daysSincePush })
            }
          />
        </TileGrid>

        <div className="mt-12">
          <SwipeRow>
            <EarlyPanel
              repo={repo}
              parts={early?.p ?? null}
              facts={early?.f ?? null}
              ageDays={ageDays}
            />

            <Panel
              docs="early-signal"
              docsLabel={tr("How the score works / what it can't predict")}
              title={tr("Why it's rising")}
              note={tr(
                "Written from the stored readings and the project's README — a reading aid, not an endorsement or advice.",
              )}
            >
              {about ? (
                <div className="card block p-4 text-sm leading-relaxed">
                  <p>
                    <span className="label-mono mb-1 block text-muted-foreground">
                      {tr("What it is")}
                    </span>
                    {about}
                  </p>
                  <TranslateControl text={about} what={tr("the What it is summary")} auto />
                </div>
              ) : null}
              {why.length === 0 ? (
                <StateBox className="mt-3">
                  {tr(
                    "Nothing unusual right now: this one is in the catalogue on its lifetime numbers.",
                  )}
                </StateBox>
              ) : (
                <ul className="card block mt-3 divide-y divide-border">
                  {why.map(([title, text]) => (
                    <li key={title} className="p-4">
                      <p className="label-mono text-foreground">{tr(title)}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                    </li>
                  ))}
                </ul>
              )}
              {early?.f?.hnId ? (
                <a
                  href={`https://news.ycombinator.com/item?id=${early.f.hnId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="label-mono mt-3 inline-flex min-h-6 items-center gap-1.5 text-foreground underline underline-offset-4 hover:text-signal"
                >
                  {tr("Read the Hacker News thread")}{" "}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </Panel>

            <Panel
              title={tr("Star telemetry")}
              docs="snapshots"
              docsLabel={tr("How readings are taken / why history starts late")}
              note={tr(
                "{count} stored snapshots across {days} days{latest}. Real timestamps only; the hatched stretch is before tracking began.",
                {
                  count: repo.snapshots.length,
                  days: coverageDays.toFixed(1),
                  latest: lastSnapshot
                    ? tr("; latest {when}", { when: stamp(lastSnapshot.taken_at) })
                    : "",
                },
              )}
            >
              <StarChart points={repo.snapshots} now={now} call={repo.call} />
              <GrowthPhaseLine points={repo.snapshots} now={now} />
            </Panel>

            <Panel
              docs="snapshots"
              title={tr("Trending streak · last 35 days")}
              info="streak"
              note={tr(
                "Filled = stars gained that day. Outlined = observed, no gain. Days before tracking began aren't shown.",
              )}
            >
              <TileGrid card className="grid-cols-3">
                <Tile label={tr("Current streak")} value={`${streak.streak}d`} />
                <Tile label={tr("Active days")} value={streak.activeDays} />
                <Tile label={tr("Observed days")} value={streak.observedDays} />
              </TileGrid>
              {streak.cells.length === 0 ? (
                <StateBox kind="warming" className="mt-3">
                  {tr("Warming up — needs two days of readings")}
                </StateBox>
              ) : (
                <ul className="mt-3 flex flex-wrap gap-1" aria-label={tr("Daily star gains")}>
                  {streak.cells.map((c) => (
                    <li
                      key={c.day}
                      title={`${c.day}: ${c.gain >= 0 ? "+" : ""}${c.gain}`}
                      className={`size-4 border ${c.gain > 0 ? "border-signal bg-signal" : "border-border"}`}
                    >
                      <span className="sr-only">
                        {c.day}:{" "}
                        {Math.abs(c.gain) === 1
                          ? tr("{gain} star", { gain: c.gain })
                          : tr("{gain} stars", { gain: c.gain })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </SwipeRow>
          <div className="mt-10">
            <EvidenceHistory repoId={repo.id} />
          </div>
        </div>
      </Group>

      <Group
        tab={tab}
        id="trust"
        title={tr("Trust & security")}
        hint={tr("Do the stars and the code hold up?")}
      >
        <TrustJumpRow />
        <SwipeRow>
          <Panel
            id="trust-integrity"
            className={TRUST_JUMP_OFFSET}
            title={tr("Star integrity")}
            docs="dossier"
            docsLabel={tr("How integrity is checked / what it doesn't prove")}
            info="integrity"
            note={tr(
              "Low corroboration only means the star gain lacks a commit heartbeat or fork follow-through. It is not evidence of manipulation, quality or security.",
            )}
          >
            <div className="card grid grid-cols-1 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <div className="p-4 shadow-[-1px_-1px_0_0_var(--border)]">
                <p className="num-display text-5xl">
                  {passed}
                  <span className="text-2xl text-muted-foreground"> / 3</span>
                </p>
                <p className="label-mono mt-1 text-muted-foreground">
                  {tr("Corroborating signals")}
                </p>
              </div>
              <ul className="divide-y divide-border shadow-[-1px_-1px_0_0_var(--border)]">
                {checks.map((c) => (
                  <Flag key={tr(c.label)} ok={c.ok} label={tr(c.label)} value={c.value} />
                ))}
              </ul>
            </div>
          </Panel>

          <Panel
            docs="dossier"
            id="trust-anomaly"
            className={TRUST_JUMP_OFFSET}
            docsLabel={tr("What each indicator means / what it doesn't prove")}
            title={tr("Anomaly radar")}
            info="anomaly"
            note={tr(
              "Review indicators, not evidence of manipulation. Growth rules use measured windows only; ≈ estimates never trigger one.",
            )}
          >
            {flags.length === 0 ? (
              <div className="card grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-5">
                <span className="relative flex size-12 items-center justify-center rounded-full border border-signal">
                  <span className="size-2 rounded-full bg-signal" />
                </span>
                <span>
                  <span className="block font-sans font-bold">{tr("All clear")}</span>
                  <span className="block text-sm text-muted-foreground">
                    {tr("No review thresholds triggered in the available readings.")}
                  </span>
                </span>
              </div>
            ) : (
              <ul className="divide-y divide-border border border-warn">
                {flags.map((f) => (
                  <li key={f.id} className="bg-background p-4">
                    <p className="label-mono text-warn">{f.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{tr(f.detail)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            id="trust-why"
            className={TRUST_JUMP_OFFSET}
            docs="dossier"
            title={tr("Why stars lie")}
            note={tr(
              "Heartbeat rule: measured ≥10% 7-day or ≥5% 24-hour star growth with no pushes for 90+ days. Only root files are checked for binaries.",
            )}
          >
            <TileGrid card className="grid-cols-1">
              <Tile
                label={tr("Audience · forks ÷ stars {ratio}%", { ratio: ratio.toFixed(1) })}
                value={<span className="text-xl">{audienceShape(ratio)}</span>}
              />
              <Tile
                label={tr("Velocity vs commit heartbeat")}
                value={
                  <span className={`text-xl ${silentSpike ? "text-warn" : ""}`}>
                    {silentSpike ? tr("Stars up, code silent") : tr("Heartbeat OK")}
                  </span>
                }
              />
              <Tile
                label={tr("Root files")}
                value={
                  <span className={`text-xl ${rootBinaries.length > 0 ? "text-warn" : ""}`}>
                    {!d
                      ? tr("Not read yet")
                      : rootBinaries.length > 0
                        ? rootBinaries.length === 1
                          ? tr("1 binary or minified file")
                          : tr("{n} binary or minified files", { n: rootBinaries.length })
                        : tr("Clean root")}
                  </span>
                }
              />
            </TileGrid>
          </Panel>
          <PeopleSafetyPanels
            owner={repo.owner}
            name={repo.name}
            full={repo.full_name}
            sector={repo.sector ?? null}
            basic={basicChecks({
              details: d ?? null,
              license: repo.license ?? null,
              pushedAt: repo.pushed_at ?? null,
              now,
            })}
          />
        </SwipeRow>
      </Group>

      <Group
        tab={tab}
        id="people"
        title={tr("People & risk")}
        hint={tr("Who builds it, license and upkeep")}
      >
        <div className="mb-10 grid gap-6 lg:grid-cols-2">
          <PullsIssuesPanel owner={repo.owner} name={repo.name} openIssues={repo.open_issues} />
          <ContributePanel owner={repo.owner} name={repo.name} />
        </div>
        <SwipeRow>
          <Panel
            docs="builders"
            docsLabel={tr("How builder counts work")}
            title={tr("Author")}
            note={tr(
              "Other tracked repos are the ones Omnivarus follows, not the owner's full GitHub profile.",
            )}
          >
            <div className="card grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-4">
              {repo.avatar_url ? (
                <img
                  src={`${repo.avatar_url}&s=96`}
                  alt=""
                  width={48}
                  height={48}
                  loading="lazy"
                  className="avatar size-12 shrink-0"
                />
              ) : (
                <span />
              )}
              <div className="min-w-0">
                <Link
                  to="/author/$login"
                  params={{ login: repo.owner }}
                  className="display-sm block truncate hover:text-signal"
                >
                  {repo.owner}
                </Link>
                <p className="label-mono text-muted-foreground">
                  {d?.owner
                    ? `${d.owner.type}${d.owner.since ? ` · on GitHub since ${d.owner.since.slice(0, 4)}` : ""}`
                    : tr("Profile not read")}
                </p>
              </div>
            </div>
            <TileGrid card className="grid-cols-2">
              <Tile label={tr("Other tracked repos")} value={repo.ownerRepos.count} />
              <Tile label={tr("Their tracked stars")} value={num(repo.ownerRepos.stars)} />
            </TileGrid>
            <a
              href={`${gh}/issues?q=${encodeURIComponent('is:issue is:open label:"good first issue"')}`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost mt-4 gap-2"
            >
              {tr("Good first issues")} <ArrowUpRight className="size-3.5" />
            </a>
          </Panel>

          <Panel
            title={tr("Maintainer concentration · 90 days")}
            docs="dossier"
            docsLabel={tr("How commits are sampled")}
            info="concentration"
            note={
              d
                ? tr(
                    "{sampled} sampled commits (the latest 100 at most), bots included. Concentration isn't proof of ownership or fragility.{know}",
                    {
                      sampled,
                      know: authors.some((a) => !isRealLogin(a.login))
                        ? " Unlinked email: commits whose email isn't tied to any GitHub account, not a person we know."
                        : "",
                    },
                  )
                : undefined
            }
          >
            {authors.length === 0 ? (
              <StateBox>
                {d ? tr("No commits on the default branch in 90 days.") : tr("Not read yet.")}
              </StateBox>
            ) : (
              <>
                <TileGrid card className="grid-cols-2">
                  <Tile label={tr("Top author")} value={`${topShare}%`} />
                  <Tile label={tr("Top two")} value={`${topTwo}%`} />
                </TileGrid>
                {oneAuthor ? (
                  <p className="mt-4 border-l-2 border-warn pl-3 text-sm">
                    {tr(
                      "Most recent commits come from one person ({login}, {share}%). Work can stall if they step away.",
                      { login: authorLabel(oneAuthor.login), share: oneAuthor.share },
                    )}
                  </p>
                ) : null}
                <div className="mt-4">
                  <Bars
                    rows={authors.slice(0, 6).map((a) => ({
                      label: authorLabel(a.login),
                      count: a.count,
                      suffix: `${pct(a.count, sampled)}%`,
                    }))}
                  />
                </div>
              </>
            )}
          </Panel>

          <Panel
            docs="licenses"
            docsLabel={tr("How license tiers work / not legal advice")}
            title={tr("Risk & hygiene")}
            note={tr(
              "Read from public metadata. Not a security audit, reliability guarantee or legal opinion.",
            )}
          >
            <div className="card block">
              <div className="p-4">
                <p className="num-display text-2xl">{tier}</p>
                <p className="label-mono mt-1 text-muted-foreground">
                  {detected.length === 1
                    ? tr("License file matches the wording of {detected}", {
                        detected: detected[0] ?? "",
                      })
                    : detected.length > 1
                      ? tr("License file holds the wording of several licenses: {join}", {
                          join: detected.join(", "),
                        })
                      : licenseLabel(repo.license)}
                </p>
                {ccNote && <p className="mt-2 text-sm text-muted-foreground">{ccNote}</p>}
                {repo.license === "NOASSERTION" && detected.length > 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {tr(
                      "GitHub couldn't name this file, so Omnivarus read it and found the standard wording above. The file can still add terms of its own, so read it before reusing the code. Not legal advice.",
                    )}
                  </p>
                )}
                {repo.license === "NOASSERTION" && detected.length === 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {tr(
                      "This repo has a license file, but GitHub can't match it to a standard license: it is the project's own terms, several licenses in one file, or a standard license with extra text. Omnivarus can't tell which, so read the file before reusing the code. It is rechecked at most once an hour when this page is opened.",
                    )}
                  </p>
                )}
              </div>
              <ul className="divide-y divide-border border-t border-border">
                <Flag
                  ok={(d?.workflows ?? 0) > 0}
                  label={tr("CI/CD workflows")}
                  value={d ? (d.workflows > 0 ? `${d.workflows} found` : "No signal") : "Not read"}
                />
                <Flag
                  ok={d?.securityPolicy ?? false}
                  label={tr("Security policy")}
                  value={
                    d?.securityPolicy
                      ? d.securityPolicyOrg
                        ? "Present (owner-wide default)"
                        : "Present"
                      : "No signal"
                  }
                />
                <Flag
                  ok={d?.dependabot ?? false}
                  label={tr("Dependency updates")}
                  value={d?.dependabot ? "Configured" : "No signal"}
                />
                <Flag
                  ok={daysSincePush !== null && daysSincePush <= 30}
                  label={tr("Pushed in 30 days")}
                  value={daysSincePush === null ? "Unknown" : `${daysSincePush}d ago`}
                />
              </ul>
            </div>
            <Link
              to="/scanner"
              search={{ repo: repo.full_name }}
              className="card row-tap mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4"
            >
              <ShieldCheck className="size-6 text-signal" aria-hidden="true" />
              <span className="min-w-0">
                <span className="label-mono block text-muted-foreground">
                  {tr("Post-quantum readiness")}
                </span>
                <span className="font-sans font-bold">
                  {repo.scan
                    ? `${repo.scan.score ?? "—"} · ${scanGrade(repo.scan.score, repo.scan.codeSearched)}`
                    : tr("Not scanned yet — run a scan")}
                </span>
                {repo.scan && publicFindings(repo.scan.affected, repo.scan.advisories) ? (
                  <span className="label-mono mt-1 block text-muted-foreground">
                    {publicFindings(repo.scan.affected, repo.scan.advisories)}
                  </span>
                ) : null}
              </span>
              <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </Panel>
        </SwipeRow>
      </Group>

      <Group tab={tab} id="code" title={tr("Code")} hint={tr("What's inside, and how to run it")}>
        <SwipeRow>
          <Panel
            docs="dossier"
            docsLabel={tr("What's scanned / what isn't")}
            title={tr("Architecture x-ray · default branch")}
            note={tr(
              "Landmarks are read at the root, except Tests: test files are found anywhere in the file list, such as Go's *_test.go beside the code.",
            )}
          >
            {langs.length === 0 ? (
              <StateBox>{tr("Languages not read yet.")}</StateBox>
            ) : (
              <Bars
                rows={langs.map((l) => ({
                  label: l.name,
                  count: l.bytes,
                  suffix: `${((l.bytes / Math.max(1, langTotal)) * 100).toFixed(1)}%`,
                }))}
              />
            )}
            <ul className="mt-5 flex flex-wrap gap-1">
              {marks.map((m) =>
                m.label === "Tests" ? (
                  <TestsChip key="tests" owner={repo.owner} name={repo.name} gh={gh} />
                ) : m.path ? (
                  <li key={tr(m.label)}>
                    <a
                      href={`${gh}/tree/HEAD/${encodeURIComponent(m.path)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="chip-signal"
                    >
                      {tr(m.label)}
                    </a>
                  </li>
                ) : (
                  <li
                    key={m.label}
                    className="label-mono border border-dashed border-border px-2 py-1 text-muted-foreground"
                  >
                    {tr("{label} · none", { label: m.label })}
                  </li>
                ),
              )}
            </ul>
            {root.length > 0 ? (
              <ul
                tabIndex={0}
                aria-label={tr("Root files")}
                className="well mt-4 grid max-h-48 grid-cols-2 gap-x-4 gap-y-1 overflow-y-auto p-3 md:grid-cols-3"
              >
                {root.map((e) => (
                  <li
                    key={e.path}
                    className={`font-mono text-xs [overflow-wrap:anywhere] ${e.type === "dir" ? "text-foreground" : "text-muted-foreground"}`}
                  >
                    {e.path}
                    {e.type === "dir" ? "/" : ""}
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>

          <Panel
            docs="dossier"
            docsLabel={tr("Where commands come from / not tested")}
            title={tr("Quick launch")}
            note={tr(
              "Commands are generated from root files — not tested runs. Read the project's own instructions before running anything.",
            )}
          >
            <TileGrid card className="grid-cols-2">
              <Tile
                label={tr(setup.label)}
                value={setup.time}
                hint={tr("Estimated time to first run")}
              />
              <Tile
                label={tr("Detected")}
                value={
                  <span className="break-all font-mono text-base font-normal">
                    {setup.detected}
                  </span>
                }
              />
            </TileGrid>
            <pre
              tabIndex={0}
              aria-label={tr("Quick launch commands")}
              className="well mt-3 whitespace-pre-wrap p-4 font-mono text-xs leading-6 [overflow-wrap:anywhere]"
            >
              <code>
                <span className="text-muted-foreground">$ </span>
                git clone {gh}.git
                {"\n"}
                <span className="text-muted-foreground">$ </span>
                cd {repo.name}
                {setup.build ? (
                  <>
                    {"\n"}
                    <span className="text-muted-foreground">$ </span>
                    {setup.build}
                  </>
                ) : null}
                {setup.run ? (
                  <>
                    {"\n"}
                    <span className="text-muted-foreground">$ </span>
                    {setup.run}
                  </>
                ) : null}
              </code>
            </pre>
            <div className="mt-2">
              <CopyCommand
                text={launchScript(`${gh}.git`, repo.name, setup.build, setup.run)}
                label={tr("Copy all commands")}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                ["github.dev", `https://github.dev/${repo.full_name}`],
                ["Codespaces", `https://codespaces.new/${repo.full_name}`],
                ["Gitpod", `https://gitpod.io/#${gh}`],
              ].map(([label, href]) => (
                <a key={label} href={href} target="_blank" rel="noreferrer" className="btn-ghost">
                  {tr("Open in {label}", { label: label ?? "" })}
                </a>
              ))}
            </div>
            <RegistryInstall owner={repo.owner} name={repo.name} />
          </Panel>

          <SizePanel owner={repo.owner} name={repo.name} gh={gh} />
          <AgentReadyPanel owner={repo.owner} name={repo.name} gh={gh} />

          <EmbedPanel owner={repo.owner} name={repo.name} fullName={repo.full_name} />
        </SwipeRow>
      </Group>

      <Group
        tab={tab}
        id="rivals"
        title={tr("Rivals")}
        hint={tr("Closest repos by shared topics, side by side")}
      >
        {!rival ? (
          <StateBox>
            {tr(
              "No rivals yet: no other tracked repo is in this one's sector or shares two or more of its topics.",
            )}
          </StateBox>
        ) : (
          <SwipeRow>
            <Panel
              docs="compare"
              docsLabel={tr("How verdicts are picked")}
              title={tr("Fight card · vs closest rival")}
              note={tr(
                "Rival = the tracked repo whose topics overlap most with this one's; a repo that lists many topics counts for less. Ties go to the same sector, then the most stars per day. Another sector's repo needs two shared topics and a close overlap. ≈ estimates never win a row.",
              )}
            >
              <RivalWhy repo={repo} rival={rival} />
              <div className="card">
                <span className="card-tab break-all">
                  {tr("{a} vs {b}", { a: repo.name, b: rival.name })}
                </span>
                <div
                  className={cn(T.wrap, "mt-1")}
                  tabIndex={0}
                  role="region"
                  aria-label={tr("Fight card table")}
                >
                  <table className={T.table}>
                    <caption className="sr-only">
                      {tr("This repository against its closest rival")}
                    </caption>
                    <thead className={T.head}>
                      <tr className={T.headRow}>
                        <th scope="col" className={T.th}>
                          {tr("Metric")}
                        </th>
                        <th scope="col" className={`${T.thNum} max-w-28 break-words`}>
                          {repo.name}
                        </th>
                        <th scope="col" className={`${T.thNum} max-w-28 break-words`}>
                          {rival.name}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {fight.map(([label, mine, theirs, iWin, theyWin]) => (
                        <tr key={label} className={T.row}>
                          <th scope="row" className={T.th}>
                            {tr(label)}
                          </th>
                          <td className={`${T.tdNum} ${iWin ? "font-bold text-signal" : ""}`}>
                            {mine}
                          </td>
                          <td className={`${T.tdNum} ${theyWin ? "font-bold text-hot" : ""}`}>
                            {theirs}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  to="/compare"
                  search={{ a: repo.full_name, b: rival.full_name }}
                  className="btn-ghost"
                >
                  {tr("Open full compare")}
                </Link>
                <Link
                  to="/repo/$owner/$name"
                  params={{ owner: rival.owner, name: rival.name }}
                  className="btn-ghost"
                >
                  {tr("Rival dossier")}
                </Link>
              </div>
            </Panel>
            <Panel
              title={tr("Closest alternatives")}
              note={tr(
                "Right-hand number = momentum score: how fast stars are coming in now against the repo's size, from Omnivarus's own readings. Warming = not measured yet.",
              )}
            >
              <div className="card">
                <div className="flex items-center justify-between border-b border-border px-4 py-2">
                  <span className="label-mono text-muted-foreground">{tr("Repo")}</span>
                  <span className="label-mono text-muted-foreground">{tr("Momentum score")}</span>
                </div>
                {repo.alternatives.map((r) => (
                  <RepoLine key={r.id} repo={r} tag={<SharedTag other={r} />} />
                ))}
              </div>
            </Panel>
          </SwipeRow>
        )}
      </Group>

      <Group
        tab={tab}
        id="community"
        title={tr("Community")}
        hint={tr("What people who use it say")}
      >
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <CommunitySignals fullName={repo.full_name} />
          <Discussion
            room={repoRoom(repo.full_name)}
            title={tr("Discussion")}
            intro={tr("Using {name}? Share what you've found: wins, gotchas, alternatives.", {
              name: repo.name,
            })}
          />
        </div>
      </Group>
    </div>
  );
}

/** "Found at X stars · now Y", from our own first reading, and where the repo came from. */
function FoundLine({
  repo,
}: {
  repo: {
    stars: number;
    found_by?: string | null;
    snapshots: { taken_at: string; stars: number }[];
  };
}) {
  const tr = useT();
  const num = useNum();
  const first = firstReading(repo.snapshots[0]);
  return (
    <p className="label-mono mt-2 text-muted-foreground">
      {first ? (
        <>
          {tr("Found at")} {num(first.stars)} ★ {tr("on")} {first.at.slice(0, 10)} · {tr("now")}{" "}
          {num(repo.stars)} ·{" "}
        </>
      ) : null}
      {tr("Source:")} {tr(sourceLabel(repo.found_by))}
    </p>
  );
}

type RivalLike = { sector: string | null; shared_topics?: string[] };

/** Why this rival: the topics both repos carry, or that it is only the same sector. */
function RivalWhy({ repo, rival }: { repo: { sector: string | null }; rival: RivalLike }) {
  const tr = useT();
  const shared = rival.shared_topics ?? [];
  return (
    <p className="mb-3 text-sm text-muted-foreground">
      {shared.length ? (
        <>
          {tr("Shared topics")}:{" "}
          {shared.map((t, i) => (
            <span key={t} className="font-mono text-foreground">
              {i ? ", " : ""}#{t}
            </span>
          ))}
          {repo.sector && rival.sector !== repo.sector ? (
            <> · {tr("other sector: {sector}", { sector: rival.sector ?? "" })}</>
          ) : null}
        </>
      ) : (
        tr("Same sector, no shared topics")
      )}
    </p>
  );
}

/** Small mark after an alternative's name: how many topics it shares with this repo. */
function SharedTag({ other }: { other: RivalLike }) {
  const tr = useT();
  const n = other.shared_topics?.length ?? 0;
  if (!n) return null;
  return (
    <span
      className="label-mono text-muted-foreground"
      title={(other.shared_topics ?? []).map((t) => `#${t}`).join(" ")}
    >
      {n === 1 ? tr("1 shared topic") : tr("{n} shared topics", { n })}
    </span>
  );
}
