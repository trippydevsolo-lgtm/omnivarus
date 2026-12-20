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

type Row = { day: string; root: string; call_count: number; file_url: string };
type Check =
  | { state: "idle" }
  | { state: "busy" }
  | { state: "done"; result: LedgerCheck }
  | { state: "error" };

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const ids = (list: number[]) =>
  list
    .slice(0, 10)
    .map((id) => `#${id}`)
    .join(", ") + (list.length > 10 ? ` and ${list.length - 10} more` : "");

/** The daily fingerprint of every Call, with a check that runs in the visitor's browser. */
export function CallsProof({ rows }: { rows: Row[] }) {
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
    <Panel id="proof" level={2} className="mt-12" title="Tamper-proof record" info="fingerprint">
      <p className="mb-5 max-w-3xl text-sm text-muted-foreground">
        Once a day Omnivarus publishes a fingerprint of every call to GitHub, outside this site. If
        a call were edited later, its fingerprint would no longer match.
      </p>
      {!latest ? (
        <StateBox kind="warming">
          Warming up. The first fingerprint is published within a day of this feature going live,
          between 01:00 and 02:00 UTC.
        </StateBox>
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-3">
            <div>
              <dt className="label-mono text-muted-foreground">Latest fingerprint</dt>
              <dd className="mt-1 font-mono text-sm">{dayLabel(latest.day)}</dd>
            </div>
            <div>
              <dt className="label-mono text-muted-foreground">Calls covered</dt>
              <dd className="mt-1 font-mono text-sm tabular-nums">{latest.call_count}</dd>
            </div>
            <div className="min-w-0">
              <dt className="label-mono text-muted-foreground">SHA-256</dt>
              <dd className="mt-1 font-mono text-sm" title={latest.root}>
                <span aria-hidden="true">{shortHash(latest.root)}</span>
                <span className="sr-only">{latest.root}</span>
              </dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn-line"
              disabled={check.state === "busy"}
              onClick={() => void run(latest.day)}
            >
              {check.state === "busy" ? "Checking" : "Check it now"}
            </button>
            <a
              href={latest.file_url}
              target="_blank"
              rel="noreferrer"
              className="chip-signal inline-flex items-center gap-1"
            >
              Open the file on GitHub <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
            <a
              href={LEDGER_HISTORY_URL}
              target="_blank"
              rel="noreferrer"
              className="chip inline-flex items-center gap-1"
            >
              History <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Check it now runs in your browser: it downloads the file from GitHub and the calls from
            this site, and compares them. Your browser contacts GitHub only when you press it.
          </p>
          <div role="status" className="mt-4">
            {check.state === "done" ? (
              check.result.ok ? (
                <p className="border border-signal/60 p-4 text-sm">
                  <span className="label-mono mr-2 text-signal">Match</span>
                  {check.result.checked === 0
                    ? "The published file is consistent and lists no calls yet, so there was nothing to compare."
                    : `All ${check.result.checked} published calls are still here and unchanged since ${dayLabel(latest.day)}.`}
                  {check.result.newer > 0
                    ? ` ${check.result.newer} newer ${check.result.newer === 1 ? "call is" : "calls are"} not in this file yet; the next daily file covers ${check.result.newer === 1 ? "it" : "them"}.`
                    : ""}
                </p>
              ) : (
                <p className="border border-hot/70 p-4 text-sm">
                  <span className="label-mono mr-2 text-hot">Mismatch</span>
                  {!check.result.fileConsistent
                    ? "The published file does not match its own fingerprint. "
                    : ""}
                  {check.result.changed.length > 0
                    ? `Changed since publication: ${ids(check.result.changed)}. `
                    : ""}
                  {check.result.missing.length > 0
                    ? `No longer listed: ${ids(check.result.missing)} (a call is removed only when its repo turns private). `
                    : ""}
                  Compare with the file on GitHub to see the details.
                </p>
              )
            ) : check.state === "error" ? (
              <p className="text-sm text-warn">
                The check could not run: the file or the calls could not be downloaded. Try again,
                or follow the steps below by hand.
              </p>
            ) : null}
          </div>
        </>
      )}
      <ol className="mt-6 grid list-decimal gap-2 pl-5 text-sm text-muted-foreground marker:font-mono marker:text-signal">
        <li>
          Open the{" "}
          <a
            href={LEDGER_BRANCH_URL}
            target="_blank"
            rel="noreferrer"
            className="text-foreground underline underline-offset-4 hover:text-signal"
          >
            calls-ledger branch on GitHub
          </a>
          . There is one file per day, and GitHub's history shows when each was added.
        </li>
        <li>
          Download the calls as they are now from{" "}
          <a
            href={CALLS_EXPORT_PATH}
            className="font-mono text-foreground underline underline-offset-4 hover:text-signal"
          >
            {CALLS_EXPORT_PATH}
          </a>
          .
        </li>
        <li>
          Recompute each call's SHA-256 with the recipe in the Method docs. It must equal the value
          in every daily file published since that call was made.
        </li>
      </ol>
      <DocsLink to="calls-proof" className="mt-4">
        How the fingerprint works / what it doesn't prove
      </DocsLink>
    </Panel>
  );
}
