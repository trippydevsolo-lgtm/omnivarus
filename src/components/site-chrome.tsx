import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LogOut, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { openPalette } from "@/components/command-palette";
import { BrandMark } from "@/components/repo-bits";
import { supabase } from "@/integrations/supabase/client";
import { sweepRadar } from "@/lib/radar.functions";
import { overviewQuery } from "@/lib/radar.queries";
import { useSessionUser } from "@/lib/session";
import { formatCompact, timeAgo } from "@/lib/signals";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Radar" },
  { to: "/screener", label: "Screener" },
  { to: "/authors", label: "Authors" },
  { to: "/scanner", label: "Scanner" },
  { to: "/community", label: "Community" },
  { to: "/compare", label: "Compare" },
  { to: "/watchlist", label: "Watchlist" },
  { to: "/docs", label: "Method" },
] as const;

/** Keeps the catalogue fresh: on a fixed timer, asks the server for a sweep when the stored data is stale. */
function useAutoSweep() {
  const queryClient = useQueryClient();
  const sweep = useServerFn(sweepRadar);
  const { data } = useQuery({ ...overviewQuery, refetchInterval: 60_000 });
  const { mutate, isPending } = useMutation({
    mutationFn: () => sweep(),
    onSuccess: (result) => {
      if (result.stored > 0) void queryClient.invalidateQueries({ queryKey: ["radar"] });
    },
  });
  const overview = data?.overview;
  // The timer reads the latest state through a ref, so new data never triggers a sweep by itself.
  const latest = useRef({ overview, isPending });
  latest.current = { overview, isPending };
  useEffect(() => {
    const check = () => {
      const { overview: o, isPending: busy } = latest.current;
      if (!o || busy) return;
      const maxAge = o.state.step < o.seedSteps ? 30_000 : 300_000;
      const age = o.state.refreshed_at ? Date.now() - new Date(o.state.refreshed_at).getTime() : Infinity;
      if (age > maxAge) mutate();
    };
    const first = setTimeout(check, 2_000);
    const timer = setInterval(check, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [mutate]);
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
    return <p className="label-mono text-muted-foreground">Open-source signal, measured</p>;
  }
  const seeding = overview.state.step < overview.seedSteps;
  const ageMs = overview.state.refreshed_at ? now - new Date(overview.state.refreshed_at).getTime() : 0;
  const old = ageMs > 3_600_000;
  return (
    <p className="label-mono flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground" aria-live="polite">
      <span className={cn("inline-flex items-center gap-2", old ? "text-warn" : "text-signal")}>
        <span className={cn("size-1.5 rounded-full", old ? "bg-warn" : "bg-signal")} />
        {sweeping ? "Refreshing" : old ? "Stored data" : "Live"}
      </span>
      <span>{overview.repos.toLocaleString("en-US")} repos</span>
      <span>★ {formatCompact(overview.stars)} monitored</span>
      <span>
        {seeding && !overview.state.refreshed_at
          ? "First sweep running"
          : `Refreshed ${timeAgo(overview.state.refreshed_at, now)}`}
      </span>
    </p>
  );
}

function AccountControl() {
  const user = useSessionUser();
  const queryClient = useQueryClient();
  if (!user) {
    return (
      <Link to="/auth" className="label-mono shrink-0 border border-signal px-3 py-2 text-signal transition-colors hover:bg-signal hover:text-primary-foreground">
        Sign in
      </Link>
    );
  }
  return (
    <button
      type="button"
      title={user.email ?? "Signed in"}
      onClick={() => {
        void (async () => {
          await queryClient.cancelQueries({ queryKey: ["watchlist"] });
          queryClient.removeQueries({ queryKey: ["watchlist"] });
          await supabase.auth.signOut();
        })();
      }}
      className="label-mono inline-flex shrink-0 items-center gap-2 border border-border px-3 py-2 text-muted-foreground transition-colors hover:border-hot hover:text-hot"
    >
      <LogOut className="size-3.5" />
      <span className="hidden sm:inline">Sign out</span>
      <span className="sr-only sm:hidden">Sign out</span>
    </button>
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
        <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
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
          <span className="hidden sm:inline">Search repos</span>
          <span className="sr-only sm:hidden">Search repos</span>
          <kbd className="hidden border border-border px-1 sm:inline">/</kbd>
        </button>
        <AccountControl />
      </div>
      <nav aria-label="Main mobile" className="flex overflow-x-auto border-t border-border px-2 xl:hidden">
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
      <div className="mx-auto grid grid-cols-1 max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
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
            <li><Link to="/authors" className="hover:text-foreground">Trending authors</Link></li>
            <li><Link to="/scanner" className="hover:text-foreground">Post-quantum scanner</Link></li>
            <li><Link to="/community" className="hover:text-foreground">Community</Link></li>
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
