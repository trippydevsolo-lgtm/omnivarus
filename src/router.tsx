import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { RoutePending } from "./components/route-states";
import { ensureMessages } from "./i18n/messages";
import { readLocale } from "./i18n/read-locale";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // Skeleton only if a page change takes longer than 600 ms, then held at least 300 ms so it never flashes.
    defaultPendingComponent: RoutePending,
    defaultPendingMs: 600,
    defaultPendingMinMs: 300,
    // In the browser, the page waits for its language's strings before taking over the server's
    // HTML, so it hydrates in the same language. The strings are not in the HTML (see ensureMessages).
    hydrate: () => ensureMessages(readLocale()),
  });

  return router;
};
