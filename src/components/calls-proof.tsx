import { dateTag } from "@/i18n/date";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";

import { DocsLink, Panel, StateBox } from "@/components/kit";
import {
  CALLS_EXPORT_PATH,
  LEDGER_BRANCH_URL,
  LEDGER_HISTORY_URL,
  ledgerRawUrl,
  parseLedger,
  shortHash,
  verifyLedger,
  type CallRecord,
  type LedgerCheck,
} from "@/lib/calls-ledger";

import { useT, type Translate, useI18n } from "@/i18n";
type Row = { day: string; root: string; call_count: number; file_url: string };
type Check =
  | { state: "idle" }
  | { state: "busy" }
  | { state: "done"; result: LedgerCheck }
  | { state: "error" };

const dayLabel = (iso: string, tag?: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(dateTag(tag), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const ids = (list: number[], tr: Translate) =>
  list
    .slice(0, 10)
    .map((id) => `#${id}`)
    .join(", ") + (list.length > 10 ? tr(" and {list} more", { list: list.length - 10 }) : "");

/** The daily fingerprint of every Call, with a check that runs in the visitor's browser. */
export function CallsProof({
  rows,
  callsMade,
  className = "mt-16 scroll-mt-[calc(var(--header-h)+5.375rem)]",
}: {
  rows: Row[];
  /** How many calls exist now, so a file made before the newest call can say so. */
  callsMade?: number;
  className?: string;
}) {
  const tr = useT();
  const { tag } = useI18n();
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const latest = rows[0];

  // Only on a click: fetches the published file from GitHub and the live Calls, then compares them here.
  const run = async (day: string) => {
    setCheck({ state: "busy" });
    try {
      const [fileRes, liveRes] = await Promise.all([
        fetch(ledgerRawUrl(day), { cache: "no-store" }),
        fetch(CALLS_EXPORT_PATH, { cache: "no-store" }),
      ]);
      if (!fileRes.ok || !liveRes.ok) throw new Error("fetch failed");
      const ledger = parseLedger(await fileRes.json());
      const live = (await liveRes.json()) as { calls?: CallRecord[] };
      if (!ledger || !Array.isArray(live.calls)) throw new Error("unexpected data");
      setCheck({ state: "done", result: await verifyLedger(ledger, live.calls) });
    } catch {
      setCheck({ state: "error" });
    }
  };

  return (
    <Panel
      id="proof"
      level={2}
      className={className}
      title={tr("Tamper-proof record")}
      info="fingerprint"
    >
      <p className="mb-5 max-w-3xl text-sm text-muted-foreground">
        {tr(
          "Once a day Omnivarus publishes a fingerprint of every call to GitHub, outside this site. If a call were edited later, its fingerprint would no longer match.",
        )}
      </p>
      {!latest ? (
        <StateBox kind="warming">
          {tr(
            "Warming up. The first fingerprint is published within a day of this feature going live, between 01:00 and 02:00 UTC.",
          )}
        </StateBox>
      ) : (
        <>
          <article className="card" data-testid="proof-card">
            <span className="flex h-6 items-start gap-1">
              <span className="card-tab" data-tone="signal">
                {tr("Latest fingerprint")} · {dayLabel(latest.day, tag)}
              </span>
            </span>
            <dl className="card-stats px-4 pt-4 pb-4">
              <div>
                <dt className="label-mono text-muted-foreground">{tr("Calls covered")}</dt>
                <dd className="num-display mt-1 text-2xl tabular-nums">
                  {callsMade !== undefined && callsMade > latest.call_count
                    ? tr("{covered} of {made}", { covered: latest.call_count, made: callsMade })
                    : latest.call_count}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="label-mono text-muted-foreground">{tr("SHA-256")}</dt>
                <dd className="mt-2 break-all font-mono text-sm" title={latest.root}>
                  <span aria-hidden="true">{shortHash(latest.root)}</span>
                  <span className="sr-only">{latest.root}</span>
                </dd>
              </div>
            </dl>
            {callsMade !== undefined && callsMade > latest.call_count ? (
              <p className="px-4 pb-4 text-xs text-muted-foreground">
                {callsMade - latest.call_count === 1
                  ? tr(
                      "1 call was made after this file was written. Nothing is missing: it goes in the next daily file, published between 01:00 and 02:00 UTC.",
                    )
                  : tr(
                      "{newer} calls were made after this file was written. Nothing is missing: they go in the next daily file, published between 01:00 and 02:00 UTC.",
                      { newer: callsMade - latest.call_count },
                    )}
              </p>
            ) : null}
            <div className="card-foot flex-wrap px-4 py-3">
              <span className="flex flex-wrap items-center gap-2">
                <a
                  href={latest.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="chip inline-flex min-h-11 items-center gap-1 md:pointer-fine:min-h-9"
                >
                  {tr("Open the file on GitHub")}{" "}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
                <a
                  href={LEDGER_HISTORY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="chip inline-flex min-h-11 items-center gap-1 md:pointer-fine:min-h-9"
                >
                  {tr("History")} <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              </span>
              <button
                type="button"
                className="btn-cut min-h-11 md:pointer-fine:min-h-9"
                disabled={check.state === "busy"}
                onClick={() => void run(latest.day)}
              >
                {check.state === "busy" ? tr("Checking") : tr("Check it now")}
              </button>
            </div>
          </article>
          <p className="mt-3 text-sm text-muted-foreground">
            {tr(
              "Check it now runs in your browser: it downloads the file from GitHub and the calls from this site, and compares them. Your browser contacts GitHub only when you press it.",
            )}
          </p>
          <div role="status" className="mt-4">
            {check.state === "done" ? (
              check.result.ok ? (
                <p className="border border-signal/60 p-4 text-sm">
                  <span className="label-mono mr-2 text-signal">{tr("Match")}</span>
                  {check.result.checked === 0
                    ? tr(
                        "The published file is consistent and lists no calls yet, so there was nothing to compare.",
                      )
                    : tr(
                        "All {checked} published calls are still here and unchanged since {day}.",
                        { checked: check.result.checked, day: dayLabel(latest.day, tag) },
                      )}
                  {check.result.newer > 0
                    ? " " +
                      (check.result.newer === 1
                        ? tr("1 newer call is not in this file yet; the next daily file covers it.")
                        : tr(
                            "{newer} newer calls are not in this file yet; the next daily file covers them.",
                            { newer: check.result.newer },
                          ))
                    : ""}
                </p>
              ) : (
                <p className="border border-hot/70 p-4 text-sm">
                  <span className="label-mono mr-2 text-hot">{tr("Mismatch")}</span>
                  {!check.result.fileConsistent
                    ? tr("The published file does not match its own fingerprint. ")
                    : ""}
                  {check.result.changed.length > 0
                    ? tr("Changed since publication: {changed}. ", {
                        changed: ids(check.result.changed, tr),
                      })
                    : ""}
                  {check.result.missing.length > 0
                    ? tr(
                        "No longer listed: {missing} (a call is removed only when its repo turns private). ",
                        { missing: ids(check.result.missing, tr) },
                      )
                    : ""}
                  {tr("Compare with the file on GitHub to see the details.")}
                </p>
              )
            ) : check.state === "error" ? (
              <p className="text-sm text-warn">
                {tr(
                  "The check could not run: the file or the calls could not be downloaded. Try again, or follow the steps below by hand.",
                )}
              </p>
            ) : null}
          </div>
        </>
      )}
      <ol className="mt-6 grid list-decimal gap-2 pl-5 text-sm text-muted-foreground marker:font-mono marker:text-signal">
        <li>
          {tr("Open the")}{" "}
          <a
            href={LEDGER_BRANCH_URL}
            target="_blank"
            rel="noreferrer"
            className="text-foreground underline underline-offset-4 hover:text-signal"
          >
            {tr("calls-ledger branch on GitHub")}
          </a>
          {tr(". There is one file per day, and GitHub's history shows when each was added.")}
        </li>
        <li>
          {tr("Download the calls as they are now from")}{" "}
          <a
            href={CALLS_EXPORT_PATH}
            className="font-mono text-foreground underline underline-offset-4 hover:text-signal"
          >
            {CALLS_EXPORT_PATH}
          </a>
          .
        </li>
        <li>
          {tr(
            "Recompute each call's SHA-256 with the recipe in the Method docs. It must equal the value in every daily file published since that call was made.",
          )}
        </li>
      </ol>
      <DocsLink to="calls-proof" className="mt-4">
        {tr("How the fingerprint works / what it doesn't prove")}
      </DocsLink>
    </Panel>
  );
}
