import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { RoutePending } from "./components/route-states";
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
  });

  return router;
};
