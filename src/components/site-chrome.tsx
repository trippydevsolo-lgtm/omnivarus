import { formatNumber } from "@/i18n/number";
import { ChevronDown, UserRound } from "lucide-react";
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
import { useEffect, useRef, useState, type RefObject } from "react";

import { openPalette } from "@/components/command-palette";
import { HelpButton } from "@/components/help-helper";
import {
  GroupMenus,
  isCurrent,
  NAV_GROUPS,
  NavPageLink,
  useNavLocation,
} from "@/components/site-nav";
import { BrandMark } from "@/components/repo-bits";
import { NewTag } from "@/components/new-tag";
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
import { useTabBarHidden } from "@/lib/use-tabbar-hidden";
import { useI18n, useT, type MessageKey, useTimeAgo } from "@/i18n";

/** Small count on the Watchlist link when watched repos changed signal label (Docs #watchlist-alerts). */
function WatchlistAlertDot({ className }: { className?: string }) {
  const t = useT();
  const count = useWatchlistAlerts();
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "inline-flex min-w-4 items-center justify-center bg-signal px-1 font-mono text-[0.6875rem] font-bold leading-4 text-primary-foreground ring-1 ring-background",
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
    return <p className="label-mono text-muted-foreground">{t("status.tagline")}</p>;
  }
  const seeding = overview.state.step < overview.seedSteps;
  const ageMs = overview.state.refreshed_at
    ? now - new Date(overview.state.refreshed_at).getTime()
    : 0;
  const old = ageMs > 3_600_000;
  const socket = live.status === "live";
  const fresh = live.lastUpdate !== null && now - live.lastUpdate < 15_000;
  return (
    <p className="label-mono flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
      <span
        className={cn("inline-flex items-center gap-2", old ? "text-warn" : "text-signal")}
        aria-live="polite"
        aria-atomic="true"
      >
        <span
          className={cn(
            "size-1.5 rounded-full",
            old ? "bg-warn" : "bg-signal",
            socket && !old && "live-dot",
            fresh && "live-dot-flash",
          )}
          aria-hidden="true"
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
      <span>{t("status.repos", { count: formatNumber(overview.repos, tag) })}</span>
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
      <Link to="/auth" className="btn-line btn-sm shrink-0 whitespace-nowrap px-2 min-[24rem]:px-3">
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
        className="btn-ghost btn-sm min-w-9 shrink-0 p-0 text-muted-foreground"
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
        className="btn-ghost btn-sm shrink-0 text-muted-foreground hover:text-hot hover:shadow-[inset_0_-2px_0_var(--hot)]"
      >
        <LogOut className="size-3.5" />
        <span className="hidden sm:inline">{t("account.signOut")}</span>
        <span className="sr-only sm:hidden">{t("account.signOut")}</span>
      </button>
    </>
  );
}

/**
 * Keep `--header-h` equal to the header's real height. The CSS value is right for the usual
 * layout, but the status strip wraps on narrow phones and the header grows, which slid sticky
 * tab bars under it and made anchors land behind it.
 */
function useHeaderHeight(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    // On wide screens the header floats below the top edge, so its sticky `top` counts too.
    const set = () => {
      // Tucked away while scrolling down: sticky tab bars move up to the top edge with it.
      if (el.dataset["tucked"] === "true") {
        root.style.setProperty("--header-h", "0px");
        return;
      }
      const top = parseFloat(getComputedStyle(el).top) || 0;
      root.style.setProperty("--header-h", `${Math.round(el.offsetHeight + top)}px`);
    };
    const mo = new MutationObserver(set);
    mo.observe(el, { attributes: true, attributeFilter: ["data-tucked"] });
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    window.addEventListener("resize", set);
    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", set);
      root.style.removeProperty("--header-h");
    };
  }, [ref]);
}

/**
 * Tuck the header away while the reader scrolls down a page and bring it back as soon as they
 * scroll up, so it stops covering content on long pages but is one flick away. It stays put near
 * the top, while a menu or field in it has focus, and while the pointer is over it.
 */
function useTuckOnScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let last = window.scrollY;
    let frame = 0;
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const root = document.documentElement;
    const tuck = (on: boolean) => {
      if ((el.dataset["tucked"] === "true") !== on) el.dataset["tucked"] = on ? "true" : "false";
      // The phone tab bar reads this and slides away with the header (see useTabBarHidden).
      if (on) root.setAttribute("data-nav-tucked", "");
      else root.removeAttribute("data-nav-tucked");
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const dy = y - last;
        if (Math.abs(dy) < 8) return;
        last = y;
        // Busy only while someone is really using it: a keyboard focus ring, an open menu, or a
        // mouse resting on it. A link clicked or tapped to change page keeps plain focus (and a
        // sticky :hover on touch screens), which used to stop the tuck on every page after it.
        const busy =
          !!el.querySelector(":focus-visible, [aria-expanded='true']") ||
          (canHover.matches && el.matches(":hover"));
        tuck(dy > 0 && y > el.offsetHeight * 2 && !busy);
      });
    };
    const show = (e: FocusEvent) => {
      // Tabbing into the header brings it back; a mouse or tap focus on a link does not need to.
      if ((e.target as HTMLElement | null)?.matches?.(":focus-visible")) tuck(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("focusin", show);
    return () => {
      window.removeEventListener("scroll", onScroll);
      el.removeEventListener("focusin", show);
      cancelAnimationFrame(frame);
      delete el.dataset["tucked"];
      root.removeAttribute("data-nav-tucked");
    };
  }, [ref]);
}

export function SiteHeader() {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  useHeaderHeight(ref);
  useTuckOnScroll(ref);
  return (
    <header
      ref={ref}
      className="nav-float sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md"
    >
      <div className="nav-float-panel">
        <div className="mx-auto flex max-w-[100rem] items-center gap-2 px-3 py-3 min-[24rem]:gap-4 min-[24rem]:px-4 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 text-signal">
            <BrandMark className="size-8" />
            <span className="font-display text-base font-bold tracking-tight text-foreground max-[30rem]:sr-only">
              OMNI<span className="text-signal">VARUS</span>
            </span>
          </Link>
          <nav aria-label={t("Main")} className="hidden xl:block">
            <GroupMenus alert={<WatchlistAlertDot />} />
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 min-[24rem]:gap-2">
            <LanguagePicker />
            <HelpButton />
            <button
              type="button"
              onClick={openPalette}
              className="btn-ghost btn-sm shrink-0 text-muted-foreground"
            >
              <Search className="size-3.5" />
              <span className="hidden whitespace-nowrap sm:inline">
                {t("search.label")}
                <span className="xl:hidden 2xl:inline">{t("search.repos")}</span>
              </span>
              <span className="sr-only sm:hidden">{t("search.full")}</span>
              <kbd className="kbd hidden sm:inline-block">/</kbd>
            </button>
          </div>
          <AccountControl />
        </div>
        <TabletNav />
        <div className="nav-float-strip border-t border-border bg-surface">
          <div className="mx-auto max-w-[100rem] px-4 py-1.5 sm:px-6">
            <StatusStrip />
          </div>
        </div>
      </div>
    </header>
  );
}

/** Tablet nav (md to xl): the same six menus as desktop, sharing one row so nothing scrolls off. */
function TabletNav() {
  const t = useT();
  return (
    <nav aria-label={t("Main")} className="hidden border-t border-border px-3 md:block xl:hidden">
      <GroupMenus size="row" alert={<WatchlistAlertDot />} />
    </nav>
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
  const { pathname } = useNavLocation();
  const hidden = useTabBarHidden(pathname) && !open;
  const tab =
    "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2 font-mono text-[0.625rem] uppercase tracking-tight min-[340px]:text-[0.6875rem] min-[340px]:tracking-normal min-[360px]:text-xs min-[420px]:tracking-wider";
  return (
    <nav
      aria-label={t("Main")}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      data-hidden={hidden || undefined}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-200 ease-out motion-reduce:transition-none md:hidden",
        hidden && "translate-y-full",
      )}
    >
      {TABS.map((tb) => (
        <Link
          key={tb.to}
          to={tb.to}
          activeOptions={{ exact: tb.to === "/" }}
          activeProps={{ className: "text-signal shadow-[inset_0_2px_0_var(--signal)]" }}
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
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] overflow-y-auto border-border pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader>
            <SheetTitle className="font-display uppercase">{t("nav.allPages")}</SheetTitle>
            <SheetDescription className="sr-only">{t("nav.allPagesHint")}</SheetDescription>
          </SheetHeader>
          <AllPages onPick={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    </nav>
  );
}

/** Phone More sheet: every page, in the same six groups as the desktop menus. */
function AllPages({ onPick }: { onPick: () => void }) {
  const t = useT();
  const { pathname, tab } = useNavLocation();
  return (
    <div className="space-y-5">
      {NAV_GROUPS.map((g) => (
        <section key={g.id} aria-labelledby={`nav-sheet-${g.id}`}>
          <h3 id={`nav-sheet-${g.id}`} className="label-mono mb-2 text-muted-foreground">
            {t(g.label)}
          </h3>
          <ul className="well-grid grid grid-cols-2 gap-px [&>li:last-child:nth-child(odd)]:col-span-2">
            {g.pages.map((p) => {
              const current = isCurrent(p, pathname, tab);
              return (
                <li key={`${p.to}${p.search?.tab ?? ""}`} className="bg-background">
                  <NavPageLink
                    page={p}
                    current={current}
                    onClick={onPick}
                    className={cn(
                      "flex min-h-12 items-center gap-1.5 px-3 py-2 font-mono text-xs uppercase tracking-wider",
                      current ? "text-signal" : "text-foreground",
                    )}
                  >
                    {t(p.label)}
                    {p.to === "/watchlist" ? <WatchlistAlertDot /> : null}
                    <NewTag path={p.to} className="text-signal" />
                  </NavPageLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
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
      data-above-tabbar=""
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex size-11 items-center justify-center border border-signal/60 bg-background/90 text-signal backdrop-blur-sm transition-colors hover:bg-signal hover:text-primary-foreground md:bottom-6 md:right-6"
    >
      <ArrowUp className="size-5" aria-hidden="true" />
    </button>
  );
}

type FooterLink = {
  label: MessageKey | string;
  to: string;
  hash?: string;
  search?: Record<string, string>;
};

// Three groups: the same links on every screen. Phones fold each group; wider screens show columns.
const FOOTER: { title: MessageKey; links: FooterLink[] }[] = [
  {
    title: "footer.explore",
    links: [
      { label: "footer.screener", to: "/screener" },
      { label: "footer.calls", to: "/calls" },
      { label: "Early evidence", to: "/calls/evidence" },
      { label: "footer.builders", to: "/authors" },
      { label: "footer.graph", to: "/graph" },
      { label: "footer.followers", to: "/authors", search: { tab: "followers" } },
      { label: "Rising", to: "/authors", search: { tab: "rising" } },
      { label: "Builder moves", to: "/authors", search: { tab: "moves" } },
      { label: "footer.scanner", to: "/scanner" },
      { label: "footer.qdayClock", to: "/qday" },
      { label: "footer.qdayBoard", to: "/qday/leaderboard" },
      { label: "footer.community", to: "/community" },
      { label: "Rooms", to: "/community/rooms" },
      { label: "footer.movers", to: "/movers" },
      { label: "footer.sectors", to: "/sectors" },
      { label: "footer.compare", to: "/compare" },
      { label: "footer.watchlist", to: "/watchlist" },
    ],
  },
  {
    title: "footer.learn",
    links: [
      { label: "About Omnivarus", to: "/about" },
      { label: "footer.method", to: "/docs" },
      { label: "Public API", to: "/developers" },
      { label: "footer.analytics", to: "/github-repository-analytics" },
      { label: "footer.roadmap", to: "/roadmap" },
      { label: "footer.changelog", to: "/changelog" },
      { label: "Method changes", to: "/changelog/method" },
      { label: "footer.status", to: "/status" },
      { label: "footer.badge", to: "/badge" },
      { label: "footer.suggest", to: "/roadmap/requests" },
      { label: "Ideas", to: "/roadmap/ideas" },
      { label: "Pricing", to: "/pricing" },
      { label: "Support & FAQ", to: "/support" },
      { label: "Partners", to: "/partners" },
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
            {l.hash || l.search ? null : <NewTag path={l.to} className="ms-1.5 text-signal" />}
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
          <p className="display-md">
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
                  className="btn-ghost btn-sm min-h-11 text-muted-foreground md:min-h-9"
                >
                  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
                    <path d={s.icon} />
                  </svg>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
          {/* Plain link, no Trustpilot widget or script: nothing loads from Trustpilot until someone clicks. Same link for everyone, no rewards for reviews. */}
          <p className="mt-3 text-sm">
            <a
              href="https://www.trustpilot.com/evaluate/omnivarus.dev"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("footer.trustpilotAria")}
              className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline md:min-h-9"
            >
              {t("footer.trustpilot")}
            </a>
          </p>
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
            <p className="label-mono text-muted-foreground">{t(g.title)}</p>
            <FooterLinks links={g.links} />
          </div>
        ))}
      </div>
    </footer>
  );
}
