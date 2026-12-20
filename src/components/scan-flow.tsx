import { Check, Copy, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { SCAN_STEPS, shareMarkdown, shareText, stepStates, type ScanStep } from "@/lib/scan-flow";
import { SITE_ORIGIN } from "@/lib/feeds";

import { useT } from "@/i18n";
/** The four steps of a scan, shown as a numbered trail. Purely a guide: every step stays reachable. */
export function StepTrail({ now }: { now: ScanStep }) {
  const tr = useT();
  const states = stepStates(now);
  return (
    <ol
      aria-label={tr("Scanner steps")}
      className="mt-8 grid grid-cols-2 border-l border-t border-border sm:grid-cols-4"
    >
      {SCAN_STEPS.map((s, i) => {
        const st = states[s.id];
        return (
          <li
            key={s.id}
            aria-current={st === "now" ? "step" : undefined}
            className={`flex items-center gap-3 border-b border-r border-border p-3 ${st === "now" ? "bg-surface" : "bg-background"}`}
          >
            <span
              aria-hidden="true"
              className={`grid size-7 shrink-0 place-items-center border font-mono text-xs ${
                st === "done"
                  ? "border-signal bg-signal text-primary-foreground"
                  : st === "now"
                    ? "border-signal text-signal"
                    : "border-border text-muted-foreground"
              }`}
            >
              {st === "done" ? <Check className="size-4" /> : i + 1}
            </span>
            <span
              className={`label-mono ${st === "todo" ? "text-muted-foreground" : "text-foreground"}`}
            >
              {s.label}
              <span className="sr-only">
                {st === "done" ? tr(" (done)") : st === "now" ? tr(" (current step)") : ""}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Honest progress while a scan runs: elapsed seconds against the usual time, no invented stages. */
export function ScanTimer({ running }: { running: boolean }) {
  const tr = useT();
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!running) return setSecs(0);
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  if (!running) return null;
  const pct = Math.min(95, (secs / 10) * 100);
  return (
    <div className="mt-6 max-w-md">
      <div className="h-1 w-full bg-border" aria-hidden="true">
        <div
          className="h-1 bg-signal transition-[width] duration-1000 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="label-mono mt-2 text-muted-foreground" role="status" aria-live="polite">
        {secs < 15
          ? tr("Scanning… {secs}s (usually about 10s)", { secs })
          : tr("Still scanning… {secs}s. Big repos and a busy GitHub take longer.", { secs })}
      </p>
    </div>
  );
}

/** Step 4: copy the link, share it with the device's share sheet, or copy a Markdown line. */
export function SharePanel({
  fullName,
  grade,
  score,
}: {
  fullName: string;
  grade: string;
  score: number | null;
}) {
  const tr = useT();
  const [copied, setCopied] = useState<"link" | "md" | null>(null);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  const url = () => `${SITE_ORIGIN}/scanner?repo=${encodeURIComponent(fullName)}`;
  const copy = async (what: "link" | "md") => {
    try {
      await navigator.clipboard.writeText(
        what === "link" ? url() : shareMarkdown(fullName, grade, url()),
      );
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast("Couldn't copy. Copy the address from your browser instead.");
    }
  };
  return (
    <section
      aria-labelledby="share-report"
      className="mt-10 border border-border bg-surface p-5 sm:p-6"
    >
      <h2 id="share-report" className="font-display text-xl font-bold">
        {tr("Share this reading")}
      </h2>
      <p className="mt-1 max-w-xl text-sm text-muted-foreground">
        {tr(
          "The link always opens the latest report for {fullName}, so it stays current after a rescan.",
          { fullName },
        )}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-line" onClick={() => void copy("link")}>
          {copied === "link" ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied === "link" ? tr("Link copied") : tr("Copy link")}
        </button>
        <button type="button" className="btn-ghost" onClick={() => void copy("md")}>
          {copied === "md" ? tr("Markdown copied") : tr("Copy Markdown")}
        </button>
        {canShare ? (
          <button
            type="button"
            className="btn-ghost"
            onClick={() =>
              void navigator
                .share({
                  title: `${fullName} · Omnivarus scanner`,
                  text: shareText(fullName, grade, score),
                  url: url(),
                })
                .catch(() => undefined)
            }
          >
            <Share2 className="size-4" aria-hidden="true" />
            {tr("Share…")}
          </button>
        ) : null}
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {copied === "link" ? tr("Link copied") : copied === "md" ? tr("Markdown copied") : ""}
      </span>
    </section>
  );
}
