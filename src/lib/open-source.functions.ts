import { createServerFn } from "@tanstack/react-start";

import { createMemoCache } from "./memo-cache";
import { REPO_NAME, REPO_OWNER } from "./open-source";
import { loadOpenSource, type OpenSourceData } from "./open-source.server";
import { gh, publicDb } from "./radar.server";

/** One GitHub read per server instance every 10 minutes, shared by every visitor. */
const OPEN_SOURCE_MS = 600_000;
/** A fallback answer is kept only 2 minutes, so GitHub is asked again soon. */
const FALLBACK_MS = 120_000;
const cache = createMemoCache({ ttlMs: OPEN_SOURCE_MS, max: 2 });
let fallbackAt = 0;

export const getOpenSource = createServerFn({ method: "GET" }).handler(
  async (): Promise<OpenSourceData> => {
    if (fallbackAt && Date.now() - fallbackAt > FALLBACK_MS) {
      cache.forget("self");
      fallbackAt = 0;
    }
    const value = await cache.get("self", () =>
      loadOpenSource({
        github: (path) => gh(path),
        lastReading: async () =>
          (
            await publicDb()
              .from("repos")
              .select("stars, forks, open_issues")
              .eq("full_name", `${REPO_OWNER}/${REPO_NAME}`)
              .maybeSingle()
          ).data,
      }),
    );
    if (value.statsFrom !== "github" || value.contributors.length === 0) fallbackAt ||= Date.now();
    return value;
  },
);
