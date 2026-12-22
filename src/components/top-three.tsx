import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { EarlyChip, SignalBadge, Velocity } from "@/components/repo-bits";
import { starPath } from "@/lib/hero-dossier";
import type { RepoLike } from "@/lib/radar.queries";
import { classifySignal, formatCompact, licenseShort } from "@/lib/signals";
import { cn } from "@/lib/utils";

import { useT, useTimeAgo } from "@/i18n";

/** Every size shows 2 · 1 · 3 like a podium; the DOM (and screen readers) keep the order 1, 2, 3. */
const PODIUM_ORDER = ["order-2", "order-1", "order-3"] as const;
/** Ranks (0-based) in the order they sit on screen: #2, #1, #3. */
const SCREEN_ORDER = [1, 0, 2] as const;

function TopCard({ repo, rank }: { repo: RepoLike; rank: number }) {
  const tr = useT();
  const first = rank === 1;
  const hot = classifySignal(repo) === "BREAKOUT";
  const chart = starPath(repo.spark ?? [], 300, 64);
  const stroke = hot ? "var(--hot)" : "var(--signal)";
  const id = `top3-${rank}`;
  return (
    <article
      aria-labelledby={id}
      className={cn(
        "top3-card relative flex h-full min-w-0 flex-col border bg-background/95 px-5 pb-5 pt-5 text-center backdrop-blur-sm",
        first ? "top3-first border-signal lg:pt-8 lg:pb-7" : "border-signal/45",
      )}
    >
      {first ? <span className="top3-crown" aria-hidden="true" /> : null}
      <div className="flex items-center justify-between gap-2">
        <span className="num border border-border bg-foreground/5 px-2 py-0.5 text-sm font-bold">
          <span className="sr-only">{tr("Rank")} </span>#{rank}
        </span>
        <span className="text-sm" aria-label={tr("24 hour stars")}>
          <Velocity value={repo.v24h} measured={repo.v24h_measured} />
        </span>
      </div>

      {repo.avatar_url ? (
        <img
          src={`${repo.avatar_url}&s=120`}
          alt=""
          width={56}
          height={56}
          loading="lazy"
          decoding="async"
          className="mx-auto mt-3 size-14 border border-border"
        />
      ) : (
        <span className="mx-auto mt-3 block size-14 border border-border" aria-hidden="true" />
      )}

      <h3 id={id} className="mt-3 min-w-0 font-mono text-lg lg:text-base xl:text-lg">
        <Link
          to="/repo/$owner/$name"
          params={{ owner: repo.owner, name: repo.name }}
          className="hover:text-signal"
        >
          <span className="text-muted-foreground">{repo.owner}/</span>
          <span className="break-all font-bold">{repo.name}</span>
        </Link>
      </h3>
      <p className="mx-auto mt-1.5 line-clamp-2 min-h-10 max-w-xs text-sm text-muted-foreground">
        {repo.description ?? tr("No description given.")}
      </p>
      <div className="mt-3 flex justify-center">
        <SignalBadge repo={repo} />
      </div>

      {chart ? (
        <svg
          viewBox="0 0 300 64"
          preserveAspectRatio="none"
          className="mt-3 h-14 w-full"
          role="img"
          aria-label={tr("Stars over recent readings: {spark} to {spark2}", {
            spark: Math.min(...(repo.spark ?? [])).toLocaleString("en-US"),
            spark2: Math.max(...(repo.spark ?? [])).toLocaleString("en-US"),
          })}
        >
          <path d={chart.area} fill={stroke} fillOpacity="0.12" />
          <path d={chart.line} fill="none" stroke={stroke} strokeWidth="2" />
        </svg>
      ) : (
        <p className="mt-3 flex h-14 items-center justify-center border border-dashed border-border text-xs text-muted-foreground">
          {tr("The star line appears after two readings.")}
        </p>
      )}

      <dl className="mt-3 grid grid-cols-3 border-y border-border py-2.5">
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Momentum")}</dt>
          <dd className={cn("num mt-0.5 text-lg", hot ? "text-hot" : "text-signal")}>
            {repo.momentum.toFixed(1)}
          </dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Stars")}</dt>
          <dd className="num mt-0.5 text-lg">{formatCompact(repo.stars)}</dd>
        </div>
        <div>
          <dt className="label-mono text-muted-foreground">{tr("Forks")}</dt>
          <dd className="num mt-0.5 text-lg">{formatCompact(repo.forks)}</dd>
        </div>
      </dl>

      <p className="label-mono mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-muted-foreground">
        {repo.flagged ? (
          <span className="text-warn">{tr("Flagged")}</span>
        ) : (
          <span>
            <span className="text-signal" aria-hidden="true">
              ✓
            </span>{" "}
            {tr("No flags")}
          </span>
        )}
        <span>{licenseShort(repo.license)}</span>
        <EarlyChip repo={repo} />
      </p>

      <Link
        to="/repo/$owner/$name"
        params={{ owner: repo.owner, name: repo.name }}
        aria-label={tr("Open dossier for {full}", { full: `${repo.owner}/${repo.name}` })}
        className={cn(
          "mt-auto inline-flex min-h-11 items-center justify-center gap-2 border border-signal font-display text-sm font-bold uppercase",
          first ? "bg-signal text-primary-foreground" : "text-signal hover:bg-signal/10",
        )}
      >
        {tr("Open dossier")} <ArrowUpRight className="size-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

/**
 * Full-width "Top 3 blips" band under the hero. Uses the rows the home page already loaded
 * (flagged repos are excluded there), so it costs no extra request. Desktop: a 2 · 1 · 3 podium.
 * Below lg: the same 2 · 1 · 3 order as a slider, one card at a time, opening on #1 in the middle;
 * swiped or moved with the arrows; nothing rotates on its own.
 */
export function TopThree({ repos, readAt }: { repos: RepoLike[]; readAt: string | null }) {
  const tr = useT();
  const ago = useTimeAgo();
  const list = repos.slice(0, 3);
  const track = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  // Which card is in view on the slider: the one closest to its middle.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const pick = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const mid = box.left + box.width / 2;
      let best = -1;
      let dist = Infinity;
      el.querySelectorAll<HTMLElement>("[data-i]").forEach((c) => {
        const r = c.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mid);
        if (d < dist) {
          dist = d;
          best = Number(c.dataset["i"] ?? 0);
        }
      });
      if (best >= 0) setActive(best);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(pick);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [list.length]);

  const screen = SCREEN_ORDER.filter((i) => i < list.length);

  // Put a card (by rank index) in the middle of the slider.
  const show = useCallback((i: number, smooth: boolean) => {
    const el = track.current;
    const card = el?.querySelector<HTMLElement>(`[data-i="${i}"]`);
    if (!el || !card) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const box = el.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const left = el.scrollLeft + c.left - box.left - (box.width - c.width) / 2;
    if (typeof el.scrollTo === "function") {
      el.scrollTo({ left, behavior: smooth && !reduce ? "smooth" : "auto" });
    } else {
      el.scrollLeft = left;
    }
    setActive(i);
  }, []);

  // #1 sits in the middle and is the card in view when the page opens.
  useEffect(() => {
    if (list.length > 1) show(0, false);
  }, [list.length, show]);

  // Arrows move one place left or right on screen (#2 ← #1 → #3), wrapping at the ends.
  const step = (d: number) => {
    const n = screen.length;
    if (n === 0) return;
    const pos = Math.max(0, screen.indexOf(active as 0 | 1 | 2));
    const next = screen[(pos + d + n) % n];
    if (next !== undefined) show(next, true);
  };

  if (list.length === 0) return null;

  return (
    <section
      aria-labelledby="top3-title"
      aria-roledescription={tr("carousel")}
      className="top3-band relative overflow-hidden border-b border-border"
    >
      <div className="relative mx-auto max-w-[100rem] px-4 py-12 sm:px-6 lg:py-14">
        <p className="label-mono text-center text-signal">{tr("Ranked by measured momentum")}</p>
        <h2
          id="top3-title"
          className="mt-2 text-center font-display text-4xl font-black uppercase leading-[0.95] sm:text-6xl"
        >
          {tr("Top 3 blips")}
        </h2>
        <p className="label-mono mt-3 text-center text-muted-foreground" suppressHydrationWarning>
          {readAt && now ? tr("Read {now}", { now: ago(readAt, now) }) : tr("Live")}
          {" · "}
          {tr("Flagged repos never appear here")}
        </p>

        <div className="relative mx-auto mt-10 max-w-6xl lg:mt-12">
          <ol
            ref={track}
            className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pt-7 before:shrink-0 before:content-[''] before:w-[calc(7%-1rem)] after:order-last after:shrink-0 after:content-[''] after:w-[calc(7%-1rem)] sm:before:w-[calc(20%-1rem)] sm:after:w-[calc(20%-1rem)] lg:pt-0 lg:before:hidden lg:after:hidden lg:grid lg:snap-none lg:grid-cols-[1fr_1.12fr_1fr] lg:items-end lg:gap-7 lg:overflow-visible"
          >
            {list.map((repo, i) => (
              <li
                key={repo.id}
                data-i={i}
                aria-label={tr("{n} of {total}", { n: i + 1, total: list.length })}
                className={cn(
                  "w-[86%] shrink-0 snap-center sm:w-[60%] lg:w-auto",
                  PODIUM_ORDER[i],
                  i === 0 ? "lg:-translate-y-6" : "",
                )}
              >
                <TopCard repo={repo} rank={i + 1} />
              </li>
            ))}
          </ol>
          <div className="top3-plinth hidden lg:block" aria-hidden="true" />

          {list.length > 1 ? (
            <div className="mt-6 flex items-center justify-center gap-4 lg:hidden">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={tr("Previous repo")}
                className="grid size-11 place-items-center rounded-full border border-signal text-signal"
              >
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <div className="flex gap-2">
                {screen.map((i) => (
                  <button
                    key={list[i]?.id ?? i}
                    type="button"
                    onClick={() => show(i, true)}
                    aria-label={tr("Show #{n}", { n: i + 1 })}
                    aria-current={i === active ? "true" : undefined}
                    className="grid min-h-11 min-w-6 place-items-center"
                  >
                    <span
                      className={cn(
                        "block h-2.5 rounded-full transition-all",
                        i === active ? "w-6 bg-signal" : "w-2.5 bg-border",
                      )}
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={tr("Next repo")}
                className="grid size-11 place-items-center rounded-full border border-signal text-signal"
              >
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        <p className="mt-8 text-center lg:mt-8">
          <Link
            to="/screener"
            className="label-mono inline-flex min-h-11 items-center gap-2 text-signal hover:text-foreground"
          >
            {tr("View full Screener")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </p>
      </div>
    </section>
  );
}
