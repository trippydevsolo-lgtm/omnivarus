import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NewTag } from "@/components/new-tag";
import { useT, type MessageKey } from "@/i18n";
import { cn } from "@/lib/utils";

/** One page in the main menus. `match` lists other paths that count as this page being open. */
export type NavPage = {
  label: MessageKey | string;
  hint: string;
  to: string;
  search?: { tab: string };
  exact?: boolean;
};

export type NavGroup = { id: string; label: string; pages: NavPage[] };

/**
 * Every public page, in six groups. Desktop and tablet show one menu per group; the phone More
 * sheet lists the same groups as sections. The footer keeps its own fuller list (legal pages too).
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: "discover",
    label: "Discover",
    pages: [
      { label: "nav.radar", hint: "Today's rising repos and signals", to: "/", exact: true },
      { label: "nav.screener", hint: "Filter and sort every tracked repo", to: "/screener" },
      { label: "footer.movers", hint: "Most real stars gained in 7 days", to: "/movers" },
      { label: "footer.sectors", hint: "Every sector, ranked and charted", to: "/sectors" },
      { label: "nav.compare", hint: "Put repos side by side", to: "/compare" },
      { label: "nav.watchlist", hint: "Repos you follow, with alerts", to: "/watchlist" },
    ],
  },
  {
    id: "calls",
    label: "Calls",
    pages: [
      { label: "nav.calls", hint: "Every Call, hit or miss", to: "/calls", exact: true },
      { label: "Call board", hint: "Repos closest to a Call", to: "/calls/board" },
      { label: "Already called", hint: "Every Call so far, sortable", to: "/calls/called" },
      { label: "Results", hint: "Every grade, and how each Call did since", to: "/calls/results" },
      { label: "Sweep finds", hint: "What each sweep found, by date", to: "/calls/finds" },
      {
        label: "Early evidence",
        hint: "Every repo checked, with its evidence",
        to: "/calls/evidence",
      },
      { label: "Tamper-proof record", hint: "The signed, dated log", to: "/calls/record" },
      { label: "How it works", hint: "How Calls are made and graded", to: "/calls/method" },
    ],
  },
  {
    id: "builders",
    label: "nav.builders",
    pages: [
      {
        label: "nav.builders",
        hint: "The people behind rising repos",
        to: "/authors",
        exact: true,
      },
      {
        label: "footer.followers",
        hint: "Builders gaining followers fastest",
        to: "/authors",
        search: { tab: "followers" },
      },
      {
        label: "Rising",
        hint: "Most stars gained in the last 7 days",
        to: "/authors",
        search: { tab: "rising" },
      },
      {
        label: "Builder moves",
        hint: "Who joined, left or moved up",
        to: "/authors",
        search: { tab: "moves" },
      },
      { label: "footer.graph", hint: "How builders and repos connect", to: "/graph" },
    ],
  },
  {
    id: "safety",
    label: "Safety",
    pages: [
      { label: "Post-quantum scanner", hint: "Check a repo's cryptography", to: "/scanner" },
      { label: "footer.qdayClock", hint: "Time left until Q-Day", to: "/qday", exact: true },
      { label: "footer.qdayBoard", hint: "Who is quantum-ready", to: "/qday/leaderboard" },
    ],
  },
  {
    id: "community",
    label: "nav.community",
    pages: [
      { label: "Latest", hint: "New posts from the community", to: "/community", exact: true },
      { label: "Rooms", hint: "Talk by topic", to: "/community/rooms" },
      { label: "nav.roadmap", hint: "What's planned and in progress", to: "/roadmap", exact: true },
      { label: "Ideas", hint: "Ideas we're weighing up", to: "/roadmap/ideas" },
      { label: "footer.suggest", hint: "Ask for a feature", to: "/roadmap/requests" },
    ],
  },
  {
    id: "about",
    label: "About",
    pages: [
      { label: "About Omnivarus", hint: "Who runs it and the rules it keeps", to: "/about" },
      { label: "Method & docs", hint: "How every number is worked out", to: "/docs" },
      { label: "Public API", hint: "Free JSON, CSV and feeds, no key", to: "/developers" },
      { label: "footer.badge", hint: "Show your repo's badge", to: "/badge" },
      { label: "footer.changelog", hint: "What changed and when", to: "/changelog", exact: true },
      { label: "Method changes", hint: "Every change to how scores work", to: "/changelog/method" },
      { label: "footer.status", hint: "Live health of every part", to: "/status" },
      { label: "Pricing", hint: "Free, and what isn't for sale", to: "/pricing" },
      { label: "Support & FAQ", hint: "Quick answers and how to reach us", to: "/support" },
      { label: "Partners", hint: "Sponsors, partners and investors", to: "/partners" },
      { label: "footer.contact", hint: "Reach the team", to: "/contact" },
    ],
  },
];

/** True when the page is the one open now. Followers is a tab of Builders, told apart by ?tab. */
export function isCurrent(p: NavPage, pathname: string, tab: string | undefined): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (p.search?.tab) return path === p.to && tab === p.search.tab;
  if (p.to === "/authors" && (tab === "followers" || tab === "rising" || tab === "moves"))
    return false;
  if (p.exact) return path === p.to;
  return path === p.to || path.startsWith(`${p.to}/`);
}

export function groupOf(pathname: string, tab: string | undefined): string | undefined {
  return NAV_GROUPS.find((g) => g.pages.some((p) => isCurrent(p, pathname, tab)))?.id;
}

export function useNavLocation() {
  return useRouterState({
    select: (s) => ({
      pathname: s.location.pathname,
      tab: (s.location.search as { tab?: unknown }).tab as string | undefined,
    }),
  });
}

/**
 * A link to a menu page: fixed app routes, checked at build time elsewhere. Forwards its ref and
 * props so the menu can move keyboard focus onto it.
 */
export const NavPageLink = forwardRef<
  HTMLAnchorElement,
  Omit<ComponentPropsWithoutRef<"a">, "href" | "target"> & { page: NavPage; current: boolean }
>(function NavPageLink({ page, current, children, ...rest }, ref) {
  return (
    <Link
      ref={ref}
      {...rest}
      to={page.to as "/"}
      {...(page.search ? { search: page.search as never } : {})}
      activeOptions={{ exact: true, includeSearch: true }}
      activeProps={{ "aria-current": current ? "page" : undefined }}
      aria-current={current ? "page" : undefined}
    >
      {children}
    </Link>
  );
});

/** Six menus, one per group, each opening a panel of its pages with a line on what each is for. */
export function GroupMenus({
  className,
  alert,
  size = "header",
}: {
  className?: string;
  /** Shown beside the group holding Watchlist when watched repos changed. */
  alert?: ReactNode;
  size?: "header" | "row";
}) {
  const t = useT();
  const { pathname, tab } = useNavLocation();
  const active = groupOf(pathname, tab);
  return (
    <ul className={cn("flex items-center", className)}>
      {NAV_GROUPS.map((g) => (
        <li key={g.id} className={size === "row" ? "flex-1" : undefined}>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              className={cn(
                "group inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs font-medium uppercase tracking-wider transition-colors outline-none focus-visible:ring-2 focus-visible:ring-signal data-[state=open]:text-signal",
                size === "row" ? "min-h-11 w-full justify-center px-2" : "min-h-9 px-2 2xl:px-3",
                active === g.id ? "text-signal" : "text-foreground/85 hover:text-signal",
              )}
            >
              <span className={cn(active === g.id && "border-b-2 border-signal pb-0.5")}>
                {t(g.label)}
              </span>
              {g.id === "discover" ? alert : null}
              <ChevronDown
                aria-hidden="true"
                className="size-3.5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              sideOffset={8}
              collisionPadding={12}
              className="w-[min(20rem,calc(100vw-1.5rem))] p-1.5"
            >
              {g.pages.map((p) => {
                const current = isCurrent(p, pathname, tab);
                return (
                  <DropdownMenuItem
                    key={`${p.to}${p.search?.tab ?? ""}`}
                    asChild
                    className="rounded-none p-0 focus:bg-signal/10 data-[highlighted]:bg-signal/10"
                  >
                    <NavPageLink
                      page={p}
                      current={current}
                      className={cn(
                        "flex min-h-11 w-full flex-col items-start justify-center gap-0.5 border-l-2 px-3 py-2",
                        current ? "border-signal" : "border-transparent",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-mono text-xs font-medium uppercase tracking-wider",
                          current ? "text-signal" : "text-foreground",
                        )}
                      >
                        {t(p.label)}
                        {p.to === "/watchlist" ? alert : null}
                        <NewTag path={p.to} className="text-signal" />
                      </span>
                      <span className="text-xs text-muted-foreground">{t(p.hint)}</span>
                    </NavPageLink>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      ))}
    </ul>
  );
}
