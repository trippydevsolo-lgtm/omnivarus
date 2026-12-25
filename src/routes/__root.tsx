import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { installBrowserReporting } from "@/lib/sentry";
import { canonicalUrl } from "@/lib/feeds";
import { CompareTray } from "@/components/compare-tray";
import { CommandPalette } from "@/components/command-palette";
import { HelpHelper } from "@/components/help-helper";
import { Shortcuts } from "@/components/shortcuts";
import { NavProgress } from "@/components/route-states";
import { BackToTop, MobileTabBar, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { TranslationNote } from "@/components/translation-note";
import { Toaster } from "@/components/ui/sonner";
import { LiveSync } from "@/hooks/use-live";
import { MaintenanceBanner } from "@/components/maintenance-banner";
import { SITE_STATUS_OFF, type SiteStatus } from "@/lib/site-status";
import { siteStatusQuery } from "@/lib/site-status.queries";
import { PrivacyNotice } from "@/components/privacy-notice";
import { I18nProvider, useT } from "@/i18n";
import { localeDir, type Locale } from "@/i18n/locales";
import { loadMessages } from "@/i18n/messages";
import { readLocale } from "@/i18n/read-locale";
import { uploadLocalFollows } from "@/hooks/use-follows";
import { uploadLocalWatchlist } from "@/hooks/use-watchlist";
import { getSupabase } from "@/integrations/supabase/lazy";
import { syncGithubName } from "@/lib/github-name.functions";
import { setSessionUser } from "@/lib/session";
import { NotFound as NotFoundComponent } from "@/components/not-found";
import spaceGroteskFont from "@/assets/fonts/space-grotesk.woff2?url";
import jetbrainsMonoFont from "@/assets/fonts/jetbrains-mono.woff2?url";
import unboundedFont from "@/assets/fonts/unbounded.woff2?url";

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const t = useT();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("error.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("error.body")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("error.retry")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("notFound.home")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // The maintenance banner is part of the first paint. A failed read must never take a page down.
  // The language comes from the visitor's saved cookie, so the server renders the page in it.
  loader: async ({ context }) => {
    const locale = readLocale();
    const [siteStatus, messages] = await Promise.all([
      context.queryClient.ensureQueryData(siteStatusQuery).catch(() => SITE_STATUS_OFF),
      loadMessages(locale),
    ]);
    return { siteStatus, locale, messages };
  },
  head: () => ({
    // Each content route, / included, must still set its own head() with title, description,
    // og:title and og:description. Never add og:title, og:description, og:image or twitter:image
    // here: every page without its own would inherit the homepage's preview.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Proves ownership of the site to Google Search Console. Keep it: removing it unverifies the site.
      {
        name: "google-site-verification",
        content: "ANlr8DWA9UZ4EJkKSjjnwsIGS2L4gxiwvMBOLtj2DkQ",
      },
      { title: "Omnivarus — the intelligence behind what's next" },
      {
        name: "description",
        content:
          "Omnivarus, the intelligence behind what's next (formerly FirstBlip): it sweeps 25 developer sectors on GitHub, measures star velocity and momentum, and surfaces breakout open-source repos early.",
      },
      { name: "author", content: "Omnivarus" },
      // No og:title or og:description here: a page without its own would repeat the homepage's
      // preview. Scrapers then fall back to that page's own <title> and description instead.
      { property: "og:site_name", content: "Omnivarus" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#000000" },
      { name: "apple-mobile-web-app-title", content: "Omnivarus" },
    ],
    // Runs before any app script: tells zod to skip its `new Function` probe, which our CSP
    // (no 'unsafe-eval') blocks and Chrome then logs as an issue, costing Lighthouse Best Practices.
    // Validation is unchanged, it just uses zod's non-JIT path.
    scripts: [{ children: "globalThis.__zod_globalConfig={jitless:true};" }],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
      {
        rel: "alternate",
        type: "application/rss+xml",
        title: "Omnivarus changelog",
        href: "/feeds/changelog.xml",
      },
      {
        rel: "alternate",
        type: "application/rss+xml",
        title: "Omnivarus: Called it",
        href: "/feeds/calls.xml",
      },
      // Fonts are self-hosted (src/assets/fonts, declared in styles.css, hashed so they cache for a year); preload the three used above the fold (mono labels are in the first screen too).
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: unboundedFont,
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: spaceGroteskFont,
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: jetbrainsMonoFont,
        crossOrigin: "anonymous",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // Every page names omnivarus.dev as its main address, so search engines index the custom domain
  // and not the old lovable.app address or a preview. Query strings (filters, pages) are dropped.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const canonical = canonicalUrl(pathname);
  const locale = useRouterState({
    select: (s) => (s.matches[0]?.loaderData as { locale?: Locale } | undefined)?.locale ?? "en",
  });
  return (
    <html lang={locale} dir={localeDir(locale)}>
      <head>
        <HeadContent />
        {/* Keep this separate: route metadata deduplicates names, but both Google ownership tags must survive. */}
        <meta
          name="google-site-verification"
          content="bslBaRlnwzS7r7eB4Oiuvk3rV9y288sIG88h-0-2We8"
        />
        <link rel="canonical" href={canonical} />
        <meta property="og:url" content={canonical} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { siteStatus, locale, messages } = Route.useLoaderData();
  const router = useRouter();

  // Uncaught errors on omnivarus.dev go to Sentry (see src/lib/sentry.ts for what is sent).
  useEffect(() => installBrowserReporting(), []);

  // The one auth listener: keeps the session store current and refreshes data on identity changes.
  useEffect(() => {
    const toUser = (u: { id: string; email?: string | undefined } | null | undefined) =>
      u ? { id: u.id, email: u.email ?? null } : null;
    // The client loads on demand (lazy.ts); until it arrives the header shows signed-out.
    let cancelled = false;
    let sentNameToken = "";
    let unsubscribe = () => {};
    void getSupabase().then((supabase) => {
      if (cancelled) return;
      void supabase.auth
        .getSession()
        .then(({ data }) => setSessionUser(toUser(data.session?.user)));
      const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
        setSessionUser(toUser(session?.user));
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
        void router.invalidate();
        if (event === "SIGNED_OUT") return;
        const userId = session?.user.id;
        // GitHub sign-in (WorkOS) carries no name in the sign-in record: hand the provider's own
        // token to the server once, which asks WorkOS for the name. Google sign-in has no such token.
        const providerToken = session?.provider_token;
        if (event === "SIGNED_IN" && providerToken && providerToken !== sentNameToken) {
          sentNameToken = providerToken;
          setTimeout(() => {
            void syncGithubName({ data: { token: providerToken } }).catch(() => {});
          }, 0);
        }
        // Deferred: Supabase calls inside this callback would deadlock on the auth lock.
        setTimeout(() => {
          void (
            userId
              ? Promise.all([uploadLocalWatchlist(userId), uploadLocalFollows(userId)])
              : Promise.resolve()
          ).then(() => queryClient.invalidateQueries());
        }, 0);
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [router, queryClient]);

  // Installable app: the service worker only adds an offline page and never caches data.
  // Skipped in development and inside the editor preview frame.
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator) || window.self !== window.top)
      return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  // Remember the last page that isn't /auth, so signing in returns there (read in auth.tsx).
  useEffect(() => {
    const remember = (loc: { pathname: string; searchStr: string }) => {
      if (loc.pathname === "/auth" || loc.pathname.startsWith("/auth/")) return;
      try {
        sessionStorage.setItem("fb:returnTo", loc.pathname + loc.searchStr);
      } catch {
        // Storage can be blocked; sign-in then falls back to the watchlist.
      }
    };
    remember(router.state.location);
    return router.subscribe("onResolved", (evt) => remember(evt.toLocation));
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale={locale} messages={messages}>
        <Chrome siteStatus={siteStatus} />
      </I18nProvider>
    </QueryClientProvider>
  );
}

function Chrome({ siteStatus }: { siteStatus: SiteStatus }) {
  const t = useT();
  return (
    <>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-signal focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        {t("chrome.skip")}
      </a>
      <NavProgress />
      <LiveSync />
      <SiteHeader />
      <MaintenanceBanner initial={siteStatus} />
      <TranslationNote />
      <main id="main-content" tabIndex={-1} className="outline-hidden">
        <Outlet />
      </main>
      <SiteFooter />
      <BackToTop />
      <CompareTray />
      <MobileTabBar />
      <CommandPalette />
      <HelpHelper />
      <Shortcuts />
      <PrivacyNotice />
      <Toaster
        theme="dark"
        position="bottom-right"
        mobileOffset={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
      />
    </>
  );
}
