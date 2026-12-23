import { ChevronDown, ChevronRight, UserRound } from "lucide-react";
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
import { getSupabase } from "@/integrations/supabase/lazy";
import { sweepRadar } from "@/lib/radar.functions";
import { overviewQuery } from "@/lib/radar.queries";
import { useSessionUser } from "@/lib/session";
import { formatCompact, timeAgo } from "@/lib/signals";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "@/components/language-picker";
import { useWatchlistAlerts } from "@/hooks/use-watchlist-alerts";
import { useI18n, useT, type MessageKey, useTimeAgo } from "@/i18n";

const NAV = [
  { to: "/", label: "nav.radar" },
  { to: "/screener", label: "nav.screener" },
  { to: "/calls", label: "nav.calls" },
  { to: "/authors", label: "nav.builders" },
  { to: "/scanner", label: "nav.scanner" },
  { to: "/community", label: "nav.community" },
  { to: "/compare", label: "nav.compare" },
  { to: "/watchlist", label: "nav.watchlist" },
  { to: "/roadmap", label: "nav.roadmap" },
  { to: "/docs", label: "nav.method" },
] as const satisfies readonly { to: string; label: MessageKey }[];

/** Small count on the Watchlist link when watched repos changed signal label (Docs #watchlist-alerts). */
function WatchlistAlertDot({ className }: { className?: string }) {
  const t = useT();
  const count = useWatchlistAlerts();
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-4 items-center justify-center rounded-full bg-signal px-1 font-mono text-[0.625rem] font-bold leading-4 text-primary-foreground ring-1 ring-background",
        className,
      )}
    >
      <span aria-hidden="true">{count > 9 ? "9+" : count}</span>
      <span className="sr-only">
        {count === 1 ? t("1 watchlist alert") : t("{count} watchlist alerts", { count })}
      </span>
    </span>
  );
}

/**
 * Safety net only: the hourly schedule on /api/public/jobs/tick keeps the catalogue fresh. A browser
 * asks for a sweep only while the catalogue is still seeding or when the stored data is over
 * 75 minutes old (a missed schedule run). Live pings refresh open tabs, so polling stays slow.
 */
/** Past this age the hourly schedule has missed a run, so a visitor's tab may start one. */
const STALE_FALLBACK_MS = 75 * 60_000;

function useAutoSweep() {
  const queryClient = useQueryClient();
  const sweep = useServerFn(sweepRadar);
  const { data } = useQuery({ ...overviewQuery, refetchInterval: 5 * 60_000 });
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
      const maxAge = o.state.step < o.seedSteps ? 30_000 : STALE_FALLBACK_MS;
      const age = o.state.refreshed_at
        ? Date.now() - new Date(o.state.refreshed_at).getTime()
        : Infinity;
      if (age > maxAge) mutate();
    };
    const first = setTimeout(check, 2_000);
    const timer = setInterval(check, 5 * 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [mutate]);
  return { overview, sweeping: isPending };
}

function StatusStrip() {
  const ago = useTimeAgo();
  const { t, tag } = useI18n();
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
      <p className="label-mono whitespace-nowrap text-muted-foreground">{t("status.tagline")}</p>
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
        {sweeping
          ? t("status.refreshing")
          : old
            ? t("status.stored")
            : fresh
              ? t("status.justNow")
              : t("status.live")}
        <span className="sr-only">{socket ? t("status.connected") : t("status.paused")}</span>
      </span>
      <span>{t("status.repos", { count: overview.repos.toLocaleString(tag) })}</span>
      <span className="hidden sm:inline">
        {t("status.monitored", { count: formatCompact(overview.stars) })}
      </span>
      <span>
        {seeding && !overview.state.refreshed_at
          ? t("status.firstSweep")
          : t("status.refreshed", { ago: ago(overview.state.refreshed_at, now) })}
      </span>
    </p>
  );
}

function AccountControl() {
  const t = useT();
  const user = useSessionUser();
  const queryClient = useQueryClient();
  if (!user) {
    return (
      <Link
        to="/auth"
        className="label-mono shrink-0 whitespace-nowrap border border-signal px-2 py-2 text-signal transition-colors hover:bg-signal hover:text-primary-foreground min-[24rem]:px-3"
      >
        {t("account.signIn")}
      </Link>
    );
  }
  return (
    <>
      <Link
        to="/profile"
        aria-label={t("account.profile")}
        title={user.email ?? t("account.profile")}
        className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-signal hover:text-signal"
      >
        <UserRound className="size-4" aria-hidden="true" />
      </Link>
      <button
        type="button"
        title={user.email ?? t("account.signedIn")}
        onClick={() => {
          void (async () => {
            const supabase = await getSupabase();
            await queryClient.cancelQueries({ queryKey: ["watchlist"] });
            queryClient.removeQueries({ queryKey: ["watchlist"] });
            await supabase.auth.signOut();
          })();
        }}
        className="label-mono inline-flex shrink-0 items-center gap-2 border border-border px-3 py-2 text-muted-foreground transition-colors hover:border-hot hover:text-hot"
      >
        <LogOut className="size-3.5" />
        <span className="hidden sm:inline">{t("account.signOut")}</span>
        <span className="sr-only sm:hidden">{t("account.signOut")}</span>
      </button>
    </>
  );
}

export function SiteHeader() {
  const t = useT();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[100rem] items-center gap-2 px-3 py-3 min-[24rem]:gap-4 min-[24rem]:px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 text-signal">
          <BrandMark className="size-8" />
          <span className="font-display text-base font-bold tracking-tight text-foreground max-[30rem]:sr-only">
            OMNI<span className="text-signal">VARUS</span>
          </span>
        </Link>
        <nav aria-label={t("Main")} className="hidden items-center xl:flex 2xl:gap-1">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              activeProps={{ className: "bg-signal text-primary-foreground" }}
              inactiveProps={{ className: "text-foreground/85 hover:text-signal" }}
              className="inline-flex items-center gap-1 whitespace-nowrap px-1.5 py-2 font-mono text-xs font-medium uppercase tracking-wider transition-colors 2xl:px-2.5"
            >
              {t(n.label)}
              {n.to === "/watchlist" ? <WatchlistAlertDot /> : null}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 min-[24rem]:gap-2">
          <LanguagePicker />
          <HelpButton />
          <button
            type="button"
            onClick={openPalette}
            className="label-mono inline-flex shrink-0 items-center gap-2 border border-border px-3 py-2 text-muted-foreground transition-colors hover:border-signal hover:text-signal"
          >
            <Search className="size-3.5" />
            <span className="hidden whitespace-nowrap sm:inline">
              {t("search.label")}
              <span className="xl:hidden 2xl:inline">{t("search.repos")}</span>
            </span>
            <span className="sr-only sm:hidden">{t("search.full")}</span>
            <kbd className="hidden border border-border px-1 sm:inline">/</kbd>
          </button>
        </div>
        <AccountControl />
      </div>
      <TabletNav />
      <div className="border-t border-border bg-surface">
        <div className="mx-auto max-w-[100rem] px-4 py-1.5 sm:px-6">
          <StatusStrip />
        </div>
      </div>
    </header>
  );
}

/**
 * Tablet nav (md to xl): one scrolling row. When links run past the edge, a fade and an arrow
 * show there is more; the arrow scrolls the rest into view. The current page is scrolled into view.
 */
function TabletNav() {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    el.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({
      block: "nearest",
      inline: "center",
    });
    check();
    el.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      el.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  return (
    <div className="relative hidden border-t border-border md:block xl:hidden">
      <nav ref={ref} aria-label={t("Main")} className="no-scrollbar flex overflow-x-auto px-3">
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            activeOptions={{ exact: n.to === "/" }}
            activeProps={{ className: "text-signal" }}
            inactiveProps={{ className: "text-foreground/85 hover:text-signal" }}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 px-3 font-mono text-xs font-medium uppercase tracking-widest"
          >
            {t(n.label)}
            {n.to === "/watchlist" ? <WatchlistAlertDot /> : null}
          </Link>
        ))}
      </nav>
      {more ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => ref.current?.scrollBy({ left: 240, behavior: "smooth" })}
          className="absolute inset-y-0 right-0 flex w-14 items-center justify-end bg-gradient-to-l from-background via-background/90 to-transparent pr-2 text-signal"
        >
          <ChevronRight className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

const TABS = [
  { to: "/", label: "nav.radar", icon: Radar },
  { to: "/screener", label: "nav.screener", icon: SlidersHorizontal },
  { to: "/scanner", label: "nav.scanner", icon: ShieldCheck },
  { to: "/watchlist", label: "nav.watchlist", icon: Bookmark },
] as const satisfies readonly { to: string; label: MessageKey; icon: unknown }[];

/** Phone navigation: four main tabs and a sheet with everything else. */
export function MobileTabBar() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const tab =
    "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2 font-mono text-[0.6875rem] uppercase tracking-normal min-[360px]:text-xs min-[420px]:tracking-wider";
  return (
    <nav
      aria-label={t("Main")}
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {TABS.map((tb) => (
        <Link
          key={tb.to}
          to={tb.to}
          activeOptions={{ exact: tb.to === "/" }}
          activeProps={{ className: "text-signal" }}
          inactiveProps={{ className: "text-foreground/80" }}
          className={tab}
        >
          <span className="relative">
            <tb.icon className="size-5" aria-hidden="true" />
            {tb.to === "/watchlist" ? (
              <WatchlistAlertDot className="absolute -right-2.5 -top-1.5" />
            ) : null}
          </span>
          <span className="max-w-full truncate">{t(tb.label)}</span>
        </Link>
      ))}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className={cn(tab, "text-foreground/80")}>
          <Menu className="size-5" aria-hidden="true" />
          <span>{t("nav.more")}</span>
        </SheetTrigger>
        <SheetContent side="bottom" className="border-border bg-background">
          <SheetHeader>
            <SheetTitle className="font-display uppercase">{t("nav.allPages")}</SheetTitle>
            <SheetDescription className="sr-only">{t("nav.allPagesHint")}</SheetDescription>
          </SheetHeader>
          <ul className="grid grid-cols-2 gap-px border border-border bg-border">
            {NAV.map((n) => (
              <li key={n.to} className="bg-background">
                <Link
                  to={n.to}
                  onClick={() => setOpen(false)}
                  activeOptions={{ exact: n.to === "/" }}
                  activeProps={{ className: "text-signal" }}
                  className="flex items-center gap-1.5 p-4 font-mono text-sm uppercase tracking-widest"
                >
                  {t(n.label)}
                  {n.to === "/watchlist" ? <WatchlistAlertDot /> : null}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

/** Appears after a long scroll, only while scrolling back up, so it never covers what you're reading; sits above the phone tab bar. */
export function BackToTop() {
  const t = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      setShow(y > 1400 && y < last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      aria-label={t("backToTop")}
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

type FooterLink = { label: MessageKey; to: string; hash?: string; search?: Record<string, string> };

// Three groups: the same links on every screen. Phones fold each group; wider screens show columns.
const FOOTER: { title: MessageKey; links: FooterLink[] }[] = [
  {
    title: "footer.explore",
    links: [
      { label: "footer.screener", to: "/screener" },
      { label: "footer.calls", to: "/calls" },
      { label: "footer.builders", to: "/authors" },
      { label: "footer.graph", to: "/graph" },
      { label: "footer.followers", to: "/authors", search: { tab: "followers" } },
      { label: "footer.scanner", to: "/scanner" },
      { label: "footer.qdayClock", to: "/qday" },
      { label: "footer.qdayBoard", to: "/qday/leaderboard" },
      { label: "footer.community", to: "/community" },
      { label: "footer.movers", to: "/movers" },
      { label: "footer.compare", to: "/compare" },
      { label: "footer.watchlist", to: "/watchlist" },
    ],
  },
  {
    title: "footer.learn",
    links: [
      { label: "footer.method", to: "/docs" },
      { label: "footer.analytics", to: "/github-repository-analytics" },
      { label: "footer.roadmap", to: "/roadmap" },
      { label: "footer.changelog", to: "/changelog" },
      { label: "footer.status", to: "/status" },
      { label: "footer.badge", to: "/badge" },
      { label: "footer.suggest", to: "/roadmap/requests" },
      { label: "footer.limitations", to: "/docs", hash: "limitations" },
      { label: "footer.profile", to: "/profile" },
    ],
  },
  {
    title: "footer.legal",
    links: [
      { label: "footer.terms", to: "/terms" },
      { label: "footer.privacy", to: "/privacy" },
      { label: "footer.cookies", to: "/cookies" },
      { label: "footer.disclaimer", to: "/disclaimer" },
      { label: "footer.takedown", to: "/takedown" },
      { label: "footer.contact", to: "/contact" },
    ],
  },
];

function FooterLinks({ links }: { links: FooterLink[] }) {
  const t = useT();
  return (
    <ul className="mt-3 space-y-1 text-sm text-muted-foreground md:space-y-2">
      {links.map((l) => (
        <li key={`${l.to}${l.hash ?? ""}${l.search ? JSON.stringify(l.search) : ""}`}>
          <Link
            // Footer targets are fixed app routes; the router checks them at build time elsewhere.
            to={l.to as "/"}
            {...(l.hash ? { hash: l.hash } : {})}
            {...(l.search ? { search: l.search as never } : {})}
            className="inline-flex min-h-10 items-center hover:text-foreground md:min-h-6"
          >
            {t(l.label)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Official Omnivarus community accounts.
const SOCIAL = [
  {
    href: "https://discord.gg/RUA5Bq8sDz",
    label: "Discord",
    aria: "Join the Omnivarus Discord (opens in a new tab)",
    icon: "M20.32 4.37A19.8 19.8 0 0 0 15.4 2.85a13.7 13.7 0 0 0-.63 1.29 18.4 18.4 0 0 0-5.53 0 13.6 13.6 0 0 0-.64-1.29 19.7 19.7 0 0 0-4.92 1.53C.56 9.06-.28 13.62.14 18.12a19.9 19.9 0 0 0 6.04 3.05c.49-.66.92-1.36 1.29-2.1a12.9 12.9 0 0 1-2.03-.97c.17-.12.34-.25.5-.38a14.2 14.2 0 0 0 12.12 0c.16.14.33.26.5.38-.65.38-1.33.71-2.04.98.37.73.8 1.43 1.29 2.09a19.8 19.8 0 0 0 6.05-3.05c.5-5.22-.84-9.74-3.54-13.75ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42 2.18 1.09 2.16 2.42c0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.19 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42 2.18 1.09 2.16 2.42c0 1.34-.95 2.42-2.16 2.42Z",
  },
  {
    href: "https://x.com/OMNIVARUS",
    label: "X",
    aria: "Follow @OMNIVARUS on X (opens in a new tab)",
    icon: "M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z",
  },
] as const;

export function SiteFooter() {
  const { t, locale } = useI18n();
  return (
    <footer className="mt-16 border-t border-border bg-surface pb-16 md:mt-24 md:pb-0">
      <div className="mx-auto grid max-w-[100rem] grid-cols-1 gap-6 px-4 py-8 sm:px-6 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] md:gap-8 md:py-12">
        <div>
          <p className="font-display text-2xl font-bold">
            OMNI<span className="text-signal">VARUS</span>
          </p>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">{t("footer.tagline")}</p>
          {locale !== "en" ? (
            <p className="mt-2 max-w-md text-xs text-muted-foreground">
              {t("footer.englishOfficial")}
            </p>
          ) : null}
          {/* Community links. Plain links: nothing loads from Discord or X until someone clicks. */}
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Omnivarus community">
            {SOCIAL.map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="me noopener noreferrer"
                  aria-label={s.aria}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:border-signal hover:text-foreground motion-reduce:transition-none md:min-h-9"
                >
                  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
                    <path d={s.icon} />
                  </svg>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
          {/* Directory listing badge, as Worth a Tap supplies it. The picture loads from worthatap.com (see Privacy). */}
          <a href="https://worthatap.com/apps/omnivarus" className="mt-5 inline-block">
            <img
              src="https://worthatap.com/assets/badges/listed-worthatap.svg"
              alt="Listed on Worth a Tap"
              width="144"
              height="35"
              loading="lazy"
              decoding="async"
            />
          </a>
        </div>
        {/* Phones: each group folds */}
        <div className="border-t border-border md:hidden">
          {FOOTER.map((g) => (
            <details key={g.title} className="group border-b border-border">
              <summary className="label-mono flex min-h-11 cursor-pointer list-none items-center justify-between text-signal [&::-webkit-details-marker]:hidden">
                {t(g.title)}
                <ChevronDown
                  className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <div className="pb-4">
                <FooterLinks links={g.links} />
              </div>
            </details>
          ))}
        </div>
        {/* Tablet and up: three columns */}
        {FOOTER.map((g) => (
          <div key={g.title} className="hidden md:block">
            <p className="label-mono text-signal">{t(g.title)}</p>
            <FooterLinks links={g.links} />
          </div>
        ))}
      </div>
    </footer>
  );
}
