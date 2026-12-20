import { queryOptions } from "@tanstack/react-query";

import { getSiteStatus } from "./site-status.functions";

export const siteStatusQuery = queryOptions({
  queryKey: ["site", "status"],
  queryFn: () => getSiteStatus(),
  staleTime: 60_000,
});
