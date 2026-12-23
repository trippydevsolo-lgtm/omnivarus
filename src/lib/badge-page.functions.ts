import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { loadFeatured, lookupBadgeRepo } from "./badge-page.server";

/** Public. Repo names and Call numbers only, from stored rows. */
export const getFeatured = createServerFn({ method: "GET" }).handler(async () => loadFeatured());

/** Public. Looks the repo up in stored rows only; never adds it and never calls GitHub. */
export const getBadgeRepo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ repo: z.string().max(300) }).parse(d))
  .handler(async ({ data }) => lookupBadgeRepo(data.repo));
