import { licenseShort } from "@/lib/signals";
import { Count } from "@/components/count";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";

import { CompareButton } from "@/components/compare-tray";
import { DocsLink } from "@/components/kit";
import { Momentum, SignalBadge, Velocity, WatchButton } from "@/components/repo-bits";
import { heroReasons, starPath } from "@/lib/hero-dossier";
import type { RepoRow } from "@/lib/radar.queries";
import { classifySignal, timeAgo } from "@/lib/signals";

import { useI18n, useT, useTimeAgo, useNum } from "@/i18n";
/** The home hero's right column: a live mini-dossier of the loudest blip, with real actions. */
export function HeroDossier({
  repo,
  variant = "hero",
  nameId = "hero-dossier-name",
}: {
  repo: RepoRow;
  variant?: "hero" | "chapter" | "window";
  nameId?: string;
}) {
  const num = useNum();
  const ago = useTimeAgo();
  const tr = useT();
  const { tag } = useI18n();
  // Relative times only after mount, so the server and client render the same text.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const hot = classifySignal(repo) === "BREAKOUT";
  const full = `${repo.owner}/${repo.name}`;
  const chart = starPath(repo.spark ?? [], 400, 90);
  const reasons = heroReasons(repo, now ?? Date.now(), tr, tag);
  const accent = hot ? "text-hot" : "text-signal";
  const facts: [string, React.ReactNode][] = [
    ["Momentum", <Momentum repo={repo} className={accent} />],
    ["24h", <Velocity value={repo.v24h} measured={repo.v24h_measured} />],
    [
      "Stars",
      <span className="num">
        <Count n={repo.stars} />
      </span>,
    ],
    ["Language", repo.language ?? "Not stated"],
    ["License", licenseShort(repo.license)],
    [
      "Malware check",
      repo.flagged ? <span className="text-warn">{tr("Flagged")}</span> : "No flags",
    ],
  ];

  return (
    <article
      aria-labelledby={nameId}
      className={
        variant === "window"
          ? "relative min-w-0"
          : `hero-dossier panel min-w-0 ${hot ? "shadow-[inset_2px_0_0_var(--hot)]" : "shadow-[inset_2px_0_0_var(--signal)]"}`
      }
    >
      <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
        <span className={`label-mono flex items-center gap-2 ${accent}`}>
          <span
            className={`blip-pulse size-1.5 rounded-full ${hot ? "bg-hot" : "bg-signal"}`}
            aria-hidden="true"
          />
          {variant === "chapter" ? tr("Live dossier") : tr("Loudest blip right now")}
        </span>
        <span className="label-mono text-muted-foreground" suppressHydrationWarning>
          {now ? tr("Read {now}", { now: ago(repo.fetched_at, now) }) : tr("Live")}
        </span>
      </header>

      <div className="px-5 pb-5 pt-4 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <h2 id={nameId} className="min-w-0 font-mono text-lg sm:text-xl">
            <span className="text-muted-foreground">{repo.owner}/</span>
            <span className="break-all font-bold">{repo.name}</span>
          </h2>
          <SignalBadge repo={repo} />
        </div>
        {repo.description ? (
          <p dir="auto" className="mt-2 line-clamp-2 text-sm text-muted-foreground">
            {repo.description}
          </p>
        ) : null}

        <dl className="well mt-4 grid grid-cols-2 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 px-3 py-2.5 shadow-[-1px_-1px_0_0_var(--border)]">
              <dt className="label-mono text-muted-foreground">{label}</dt>
              <dd className="mt-1 break-words text-base sm:text-lg">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex items-baseline justify-between gap-3">
          <p className="label-mono text-muted-foreground">{tr("Stars · recent readings")}</p>
          <Link
            to="/repo/$owner/$name"
            params={{ owner: repo.owner, name: repo.name }}
            className="label-mono inline-flex min-h-8 items-center text-muted-foreground underline underline-offset-4 hover:text-signal"
          >
            {tr("Full history")}
          </Link>
        </div>
        {chart ? (
          <svg
            viewBox="0 0 400 90"
            preserveAspectRatio="none"
            className="hero-chart mt-2 h-24 w-full"
            role="img"
            aria-label={tr("Stars over recent readings: {spark} to {spark2}", {
              spark: num(Math.min(...(repo.spark ?? []))),
              spark2: num(Math.max(...(repo.spark ?? []))),
            })}
          >
            <path d="M0 85H400M0 57H400M0 29H400" stroke="var(--border)" strokeWidth="1" />
            <path d={chart.area} fill={hot ? "var(--hot)" : "var(--signal)"} fillOpacity="0.12" />
            <path
              d={chart.line}
              fill="none"
              stroke={hot ? "var(--hot)" : "var(--signal)"}
              strokeWidth="2"
              pathLength={1}
            />
          </svg>
        ) : (
          <p className="well mt-2 px-3 py-6 text-center text-sm text-muted-foreground">
            {tr("The star line appears after two readings.")}
          </p>
        )}

        <p className="label-mono mt-5 text-muted-foreground">
          {variant === "chapter" ? tr("Why it stands out") : tr("Why it's on top")}
        </p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {reasons.map((r) => (
            <li key={r} className="flex gap-2" suppressHydrationWarning>
              <span className={accent} aria-hidden="true">
                ▸
              </span>
              {r}
            </li>
          ))}
        </ul>
        <DocsLink to="malware-guard" className="mt-2">
          {tr("What the malware check covers")}
        </DocsLink>
      </div>

      <footer className="flex flex-wrap gap-2 border-t border-border px-5 py-4 sm:px-6">
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          className={variant === "window" ? "btn-line btn-lg" : "btn-solid btn-lg"}
        >
          {tr("Open dossier")} <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
        <WatchButton fullName={full} withLabel />
        <CompareButton fullName={full} withLabel />
      </footer>
    </article>
  );
}
