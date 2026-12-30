import { flushReports, reportError } from "./sentry";

// The scheduler that calls the tick job gives up after 5s and the run used to die with it.
// Give it a quick answer instead and let the run finish in the background.
export const TICK_PATH = "/api/public/jobs/tick";
// 1.5 s, not 3 s: reaching the app already takes up to about a second, and the reply must land
// well inside the scheduler's 5 s.
export const TICK_ANSWER_MS = 1500;

export async function answerTickQuickly(
  run: Promise<Response>,
  waitUntil: ((p: Promise<unknown>) => void) | undefined,
  ms = TICK_ANSWER_MS,
): Promise<Response> {
  if (!waitUntil) return run;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  const first = await Promise.race([run, late]);
  clearTimeout(timer);
  if (first) return first; // finished in time, or a quick refusal such as 401
  waitUntil(
    run
      .catch((error) =>
        reportError(error, {
          runtime: "server",
          url: `https://omnivarus.dev${TICK_PATH}`,
          where: "tick",
        }),
      )
      .finally(() => flushReports()),
  );
  return Response.json({ ok: true, accepted: true }, { status: 202 });
}

type WaitUntil = (p: Promise<unknown>) => void;

/**
 * The host's way to keep work running after the reply. Nitro calls this entry with the request
 * only, so `ctx` is undefined here; it puts `waitUntil` on the request instead (and the Worker's
 * context under `runtime.cloudflare.context`). Until 30 Dec 2026 only `ctx` was read, so no tick
 * ever got its quick reply: 0 of 90 scheduler calls in the log were "accepted".
 */
export function findWaitUntil(request: Request, ctx: unknown): WaitUntil | undefined {
  const fromCtx = (ctx as { waitUntil?: WaitUntil } | undefined)?.waitUntil;
  if (typeof fromCtx === "function") return fromCtx.bind(ctx);
  const req = request as Request & {
    waitUntil?: WaitUntil;
    runtime?: { cloudflare?: { context?: { waitUntil?: WaitUntil } } };
  };
  if (typeof req.waitUntil === "function") return req.waitUntil;
  const cf = req.runtime?.cloudflare?.context;
  if (cf && typeof cf.waitUntil === "function") return cf.waitUntil.bind(cf);
  return undefined;
}
