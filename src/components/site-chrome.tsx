import { UserRound } from "lucide-react";
import { useLiveStatus } from "@/hooks/use-live";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUp,
  Bookmark,
  LogOut,
  Menu,
  Radar,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { openPalette } from "@/components/command-palette";
import { HelpButton } from "@/components/help-helper";
import { BrandMark } from "@/components/repo-bits";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { sweepRadar } from "@/lib/radar.functions";
import { overviewQuery } from "@/lib/radar.queries";
import { useSessionUser } from "@/lib/session";
import { formatCompact, timeAgo } from "@/lib/signals";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Radar" },
  { to: "/screener", label: "Screener" },
  { to: "/calls", label: "Called it" },
  { to: "/authors", label: "Builders" },
  { to: "/scanner", label: "Scanner" },
  { to: "/community", label: "Community" },
  { to: "/compare", label: "Compare" },
  { to: "/watchlist", label: "Watchlist" },
  { to: "/roadmap", label: "Roadmap" },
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
      const age = o.state.refreshed_at
        ? Date.now() - new Date(o.state.refreshed_at).getTime()
        : Infinity;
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
  const live = useLiveStatus();
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(t);
  }, []);

  if (!hydrated || !overview || now === 0) {
    return (
      <p className="label-mono whitespace-nowrap text-muted-foreground">
        Open-source signal, measured
      </p>
    );
  }
  const seeding = overview.state.step < overview.seedSteps;
  const ageMs = overview.state.refreshed_at
    ? now - new Date(overview.state.refreshed_at).getTime()
    : 0;
  const old = ageMs > 3_600_000;
  const socket = live.status === "live";
  const fresh = live.lastUpdate !== null && now - live.lastUpdate < 15_000;
  return (
    <p
      className="label-mono flex items-center gap-x-4 overflow-hidden whitespace-nowrap text-muted-foreground"
      aria-live="polite"
    >
      <span className={cn("inline-flex items-center gap-2", old ? "text-warn" : "text-signal")}>
        <span
          className={cn(
            "size-1.5 rounded-full",
            old ? "bg-warn" : "bg-signal",
            socket && !old && "live-dot",
            fresh && "live-dot-flash",
          )}
        />
        {sweeping ? "Refreshing" : old ? "Stored data" : fresh ? "Updated just now" : "Live"}
        <span className="sr-only">
          {socket ? ", connected for live updates" : ", live updates paused"}
        </span>
      </span>
      <span>{overview.repos.toLocaleString("en-US")} repos</span>
      <span className="hidden sm:inline">★ {formatCompact(overview.stars)} monitored</span>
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
      <Link
        to="/auth"
        className="label-mono shrink-0 whitespace-nowrap border border-signal px-2 py-2 text-signal transition-colors hover:bg-signal hover:text-primary-foreground min-[24rem]:px-3"
      >
        Sign in
      </Link>
    );
  }
  return (
    <>
      <Link
        to="/profile"
        aria-label="Your profile"
        title={user.email ?? "Your profile"}
        className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-signal hover:text-signal"
      >
        <UserRound className="size-4" aria-hidden="true" />
      </Link>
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
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[100rem] items-center gap-2 px-3 py-3 min-[24rem]:gap-4 min-[24rem]:px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 text-signal">
          <BrandMark className="size-8" />
          <span className="font-display text-base font-bold tracking-tight text-foreground max-[24rem]:sr-only">
            OMNI<span className="text-signal">VARUS</span>
          </span>
        </Link>
        <nav aria-label="Main" className="hidden items-center xl:flex 2xl:gap-1">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              activeProps={{ className: "bg-signal text-primary-foreground" }}
              inactiveProps={{ className: "text-foreground/85 hover:text-signal" }}
              className="whitespace-nowrap px-1.5 py-2 font-mono text-xs font-medium uppercase tracking-wider transition-colors 2xl:px-2.5"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 min-[24rem]:gap-2">
          <HelpButton />
          <button
            type="button"
            onClick={openPalette}
            className="label-mono inline-flex shrink-0 items-center gap-2 border border-border px-3 py-2 text-muted-foreground transition-colors hover:border-signal hover:text-signal"
          >
            <Search className="size-3.5" />
            <span className="hidden whitespace-nowrap sm:inline">
              Search<span className="xl:hidden 2xl:inline"> repos</span>
            </span>
            <span className="sr-only sm:hidden">Search repos</span>
            <kbd className="hidden border border-border px-1 sm:inline">/</kbd>
          </button>
        </div>
        <AccountControl />
      </div>
      <nav
        aria-label="Main"
        className="no-scrollbar hidden overflow-x-auto border-t border-border px-3 md:flex xl:hidden"
      >
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            activeOptions={{ exact: n.to === "/" }}
            activeProps={{ className: "text-signal" }}
            inactiveProps={{ className: "text-foreground/85 hover:text-signal" }}
            className="shrink-0 px-3 py-2.5 font-mono text-xs font-medium uppercase tracking-widest"
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-border bg-surface">
        <div className="mx-auto max-w-[100rem] px-4 py-1.5 sm:px-6">
          <StatusStrip />
        </div>
      </div>
    </header>
  );
}

const TABS = [
  { to: "/", label: "Radar", icon: Radar },
  { to: "/screener", label: "Screener", icon: SlidersHorizontal },
  { to: "/scanner", label: "Scanner", icon: ShieldCheck },
  { to: "/watchlist", label: "Watchlist", icon: Bookmark },
] as const;

/** Phone navigation: four main tabs and a sheet with everything else. */
export function MobileTabBar() {
  const [open, setOpen] = useState(false);
  const tab =
    "flex min-w-0 flex-col items-center gap-1 px-1 py-2 font-mono text-[0.625rem] uppercase tracking-wider";
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {TABS.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          activeOptions={{ exact: t.to === "/" }}
          activeProps={{ className: "text-signal" }}
          inactiveProps={{ className: "text-foreground/80" }}
          className={tab}
        >
          <t.icon className="size-5" aria-hidden="true" />
          <span className="max-w-full truncate">{t.label}</span>
        </Link>
      ))}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className={cn(tab, "text-foreground/80")}>
          <Menu className="size-5" aria-hidden="true" />
          <span>More</span>
        </SheetTrigger>
        <SheetContent side="bottom" className="border-border bg-background">
          <SheetHeader>
            <SheetTitle className="font-display uppercase">All pages</SheetTitle>
            <SheetDescription className="sr-only">Every section of Omnivarus</SheetDescription>
          </SheetHeader>
          <ul className="grid grid-cols-2 gap-px border border-border bg-border">
            {NAV.map((n) => (
              <li key={n.to} className="bg-background">
                <Link
                  to={n.to}
                  onClick={() => setOpen(false)}
                  activeOptions={{ exact: n.to === "/" }}
                  activeProps={{ className: "text-signal" }}
                  className="block p-4 font-mono text-sm uppercase tracking-widest"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

/** Appears after a long scroll; sits above the phone tab bar. */
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 1400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={() => {
        const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
        document.getElementById("main-content")?.focus({ preventScroll: true });
      }}
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex size-11 items-center justify-center border border-signal/60 bg-background/90 text-signal backdrop-blur-sm transition-colors hover:bg-signal hover:text-primary-foreground md:bottom-6 md:right-6"
    >
      <ArrowUp className="size-5" aria-hidden="true" />
    </button>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-surface pb-16 md:pb-0">
      <div className="mx-auto grid grid-cols-1 max-w-[100rem] gap-8 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="font-display text-2xl font-bold">
            OMNI<span className="text-signal">VARUS</span>
          </p>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            The intelligence behind what&apos;s next. Formerly FirstBlip: same site, same data, new
            name. Repository data comes from the public GitHub API. Omnivarus is an independent
            project and is not affiliated with or endorsed by GitHub. Signals are not advice and
            scans are not security audits.
          </p>
        </div>
        <div>
          <p className="label-mono text-signal">Terminal</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/screener" className="hover:text-foreground">
                Screener
              </Link>
            </li>
            <li>
              <Link to="/calls" className="hover:text-foreground">
                Called it: track record
              </Link>
            </li>
            <li>
              <Link to="/authors" className="hover:text-foreground">
                Builders
              </Link>
            </li>
            <li>
              <Link to="/graph" className="hover:text-foreground">
                Builder graph
              </Link>
            </li>
            <li>
              <Link to="/authors" search={{ tab: "followers" }} className="hover:text-foreground">
                Followers trending
              </Link>
            </li>
            <li>
              <Link to="/scanner" className="hover:text-foreground">
                Post-quantum scanner
              </Link>
            </li>
            <li>
              <Link to="/qday" className="hover:text-foreground">
                Q-Day clock
              </Link>
            </li>
            <li>
              <Link to="/qday/leaderboard" className="hover:text-foreground">
                Q-Day leaderboard
              </Link>
            </li>
            <li>
              <Link to="/community" className="hover:text-foreground">
                Community
              </Link>
            </li>
            <li>
              <Link to="/compare" className="hover:text-foreground">
                Compare
              </Link>
            </li>
            <li>
              <Link to="/watchlist" className="hover:text-foreground">
                Watchlist
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="label-mono text-signal">Signal</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/docs" className="hover:text-foreground">
                Methodology
              </Link>
            </li>
            <li>
              <Link to="/roadmap" className="hover:text-foreground">
                Roadmap
              </Link>
            </li>
            <li>
              <Link to="/changelog" className="hover:text-foreground">
                Changelog
              </Link>
            </li>
            <li>
              <Link to="/roadmap" hash="community" className="hover:text-foreground">
                Suggest a feature
              </Link>
            </li>
            <li>
              <Link to="/docs" hash="limitations" className="hover:text-foreground">
                Limitations
              </Link>
            </li>
            <li>
              <Link to="/profile" className="hover:text-foreground">
                Your profile
              </Link>
            </li>
          </ul>
          <p className="label-mono mt-6 text-signal">Legal</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/terms" className="hover:text-foreground">
                Terms of use
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-foreground">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link to="/cookies" className="hover:text-foreground">
                Cookie policy
              </Link>
            </li>
            <li>
              <Link to="/disclaimer" className="hover:text-foreground">
                Disclaimer
              </Link>
            </li>
            <li>
              <Link to="/takedown" className="hover:text-foreground">
                Takedown and corrections
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
