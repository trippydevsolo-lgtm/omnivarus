import { gh } from "./radar.server";
import { readRateLimit, toWarn, warningText, type RateView } from "./rate-limit";
import { reportError } from "./sentry";

// Per worker: one warning per limit per reset window. A new worker may warn once more; that's fine.
const warned = new Map<string, number>();

export type RateLimitReading = { checkedAt: string; viaConnection: boolean; buckets: RateView[] };

/** Reads GitHub's current limits. Free: GitHub does not count this request. Never throws. */
export async function readGithubRateLimit(): Promise<RateLimitReading> {
  const body = await gh<unknown>("/rate_limit");
  return {
    checkedAt: new Date().toISOString(),
    viaConnection: Boolean(process.env["LOVABLE_API_KEY"] && process.env["GITHUB_API_KEY"]),
    buckets: readRateLimit(body),
  };
}

/** Run by the hourly job: reads the limits and sends Sentry one warning per low limit. Never throws. */
export async function watchGithubRateLimit(): Promise<{ low: string[] }> {
  try {
    const reading = await readGithubRateLimit();
    const due = toWarn(reading.buckets, warned);
    await Promise.all(
      due.map((v) =>
        reportError(new Error(warningText(v)), {
          runtime: "server",
          url: "https://omnivarus.dev/api/public/jobs/tick",
          where: "github-rate-limit",
        }),
      ),
    );
    for (const v of due) console.warn(warningText(v));
    return { low: reading.buckets.filter((b) => b.level !== "ok").map((b) => b.resource) };
  } catch (error) {
    console.error("GitHub rate-limit check failed", error);
    return { low: [] };
  }
}
