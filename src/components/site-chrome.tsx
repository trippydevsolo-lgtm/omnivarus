import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import { openPalette } from "@/components/command-palette";
import { BrandMark } from "@/components/repo-bits";
import { sweepRadar } from "@/lib/radar.functions";
import { overviewQuery } from "@/lib/radar.queries";
import { formatCompact, timeAgo } from "@/lib/signals";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Radar" },
  { to: "/screener", label: "Screener" },
  { to: "/compare", label: "Compare" },
  { to: "/watchlist", label: "Watchlist" },
  { to: "/docs", label: "Method" },
] as const;

/** Keeps the catalogue fresh: asks the server for a sweep whenever the stored data is stale. */
function useAutoSweep() {
  const queryClient = useQueryClient();
  const sweep = useServerFn(sweepRadar);
  const { data, dataUpdatedAt } = useQuery({ ...overviewQuery, refetchInterval: 30_000 });
  const { mutate, isPending } = useMutation({
    mutationFn: () => sweep(),
    onSuccess: (result) => {
      if (result.ran) void queryClient.invalidateQueries({ queryKey: ["radar"] });
    },
  });
  const overview = data?.overview;
  useEffect(() => {
    if (!overview || isPending) return;
    const maxAge = overview.state.step < overview.seedSteps ? 30_000 : 300_000;
    const age = overview.state.refreshed_at
      ? Date.now() - new Date(overview.state.refreshed_at).getTime()
      : Infinity;
    if (age > maxAge) mutate();
    // dataUpdatedAt re-checks staleness after every poll.
  }, [overview, dataUpdatedAt, isPending, mutate]);
  return { overview, sweeping: isPending };
}

function StatusStrip() {
  const hydrated = useHydrated();
  const { overview, sweeping } = useAutoSweep();
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(t);
  }, []);

  if (!hydrated || !overview || now === 0) {
    return <p className="label-mono text-muted-foreground">Connecting to telemetry…</p>;
  }
  const seeding = overview.state.step < overview.seedSteps;
  const lagging = overview.state.status === "lagging";
  return (
    <p className="label-mono flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground" aria-live="polite">
      <span className={cn("inline-flex items-center gap-2", lagging ? "text-warn" : "text-signal")}>
        <span className={cn("size-1.5 rounded-full", lagging ? "bg-warn" : "bg-signal")} />
        {sweeping ? "Sweeping" : lagging ? "GitHub lagging" : seeding ? "Building catalogue" : "Live"}
      </span>
      <span>{overview.repos.toLocaleString("en-US")} repos</span>
      <span>★ {formatCompact(overview.stars)} monitored</span>
      <span>
        {seeding
          ? `Sweep ${Math.min(overview.state.step, overview.seedSteps)}/${overview.seedSteps}`
          : `Refreshed ${timeAgo(overview.state.refreshed_at, now)}`}
      </span>
    </p>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 text-signal">
          <BrandMark className="size-8" />
          <span className="font-display text-base font-bold tracking-tight text-foreground">
            FIRST<span className="text-signal">BLIP</span>
          </span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              activeProps={{ className: "bg-signal text-primary-foreground" }}
              inactiveProps={{ className: "text-muted-foreground hover:text-foreground" }}
              className="label-mono px-3 py-2 transition-colors"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={openPalette}
          className="label-mono ml-auto inline-flex items-center gap-2 border border-border px-3 py-2 text-muted-foreground transition-colors hover:border-signal hover:text-signal"
        >
          <Search className="size-3.5" />
          Search repos
          <kbd className="hidden border border-border px-1 sm:inline">/</kbd>
        </button>
      </div>
      <nav aria-label="Main mobile" className="flex overflow-x-auto border-t border-border px-2 md:hidden">
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            activeOptions={{ exact: n.to === "/" }}
            activeProps={{ className: "text-signal" }}
            inactiveProps={{ className: "text-muted-foreground" }}
            className="label-mono shrink-0 px-3 py-2.5"
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-1.5 sm:px-6">
          <StatusStrip />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="font-display text-2xl font-bold">
            FIRST<span className="text-signal">BLIP</span>
          </p>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Open-source signal, measured. Repository data comes from the public GitHub API. FirstBlip is an
            independent project and is not affiliated with or endorsed by GitHub.
          </p>
        </div>
        <div>
          <p className="label-mono text-signal">Terminal</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/screener" className="hover:text-foreground">Screener</Link></li>
            <li><Link to="/compare" className="hover:text-foreground">Compare</Link></li>
            <li><Link to="/watchlist" className="hover:text-foreground">Watchlist</Link></li>
          </ul>
        </div>
        <div>
          <p className="label-mono text-signal">Signal</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/docs" className="hover:text-foreground">Methodology</Link></li>
            <li><Link to="/docs" hash="limitations" className="hover:text-foreground">Limitations</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
