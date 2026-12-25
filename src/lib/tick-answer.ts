import { flushReports, reportError } from "./sentry";

// The scheduler that calls the tick job gives up after 5s and the run used to die with it.
// Give it a quick answer instead and let the run finish in the background.
export const TICK_PATH = "/api/public/jobs/tick";
export const TICK_ANSWER_MS = 3000;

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
