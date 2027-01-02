// "Why it was called" on a Call receipt: the readings saved with the Call at the moment it was
// made (calls.reasons), never today's. They are part of the Call's fingerprint in the daily
// record file, so they cannot be changed later without the record showing it.
import { Link } from "@tanstack/react-router";

import { Panel } from "@/components/kit";
import { PARTS, whyRising, type Facts, type Parts } from "@/lib/early";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";

export type CallReasons = { f?: Facts | null; p?: Parts | null } | null;

/** The saved reasons in a shape the page can trust, or null when the Call has none. */
export function readReasons(raw: unknown): { f: Facts; p: Parts } | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as CallReasons;
  if (!r?.f || !r.p || typeof r.p !== "object") return null;
  return {
    f: { ...r.f, notableNames: Array.isArray(r.f.notableNames) ? r.f.notableNames : [] },
    p: r.p,
  };
}

export function CallWhy({
  reasons,
  calledAt,
  confidence,
  className = "mt-10",
}: {
  reasons: unknown;
  calledAt: string;
  confidence: number;
  className?: string;
}) {
  const tr = useT();
  const saved = readReasons(reasons);
  const when = new Date(calledAt).toISOString().slice(0, 16).replace("T", " ");
  return (
    <Panel title={tr("Why it was called")} level={2} className={className}>
      <p className="text-sm text-muted-foreground">
        {tr(
          "These are the readings saved with the Call at {when} UTC, not today's. They have never been edited: they are part of this Call's fingerprint in the daily record.",
          { when },
        )}{" "}
        <Link to="/calls/record" className="underline underline-offset-4 hover:text-signal">
          {tr("Check the record")}
        </Link>
      </p>
      {saved ? (
        <>
          <ul className="card block mt-4 divide-y divide-border">
            {whyRising(saved.f, saved.p, tr).map((r) => (
              <li key={r.title} className="px-4 py-3">
                <p className="text-sm font-medium">{r.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{r.text}</p>
              </li>
            ))}
            {saved.f.hnId ? (
              <li className="px-4 py-3 text-sm">
                <a
                  href={`https://news.ycombinator.com/item?id=${encodeURIComponent(saved.f.hnId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 hover:text-signal"
                >
                  {tr("Open the Hacker News post")}
                </a>
              </li>
            ) : null}
          </ul>
          <p className="label-mono mt-6 text-muted-foreground">
            {tr("Score parts at the Call · confidence {conf}%", { conf: confidence })}
          </p>
          <ul className="card block mt-2 divide-y divide-border">
            {PARTS.map((p) => {
              const v = saved.p[p.key] ?? null;
              return (
                <li
                  key={p.key}
                  className="grid grid-cols-[minmax(0,1fr)_5rem_4.5rem] items-center gap-3 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_8rem_4.5rem]"
                >
                  <span className="min-w-0 text-sm">
                    {tr(p.label)}{" "}
                    <span className="label-mono text-muted-foreground">· {p.weight}</span>
                  </span>
                  <span className="track h-2" aria-hidden="true">
                    {v !== null ? (
                      <span
                        className="block h-full bg-signal"
                        style={{ width: `${Math.round(v * 100)}%` }}
                      />
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "text-right font-mono text-xs tabular-nums",
                      v === null && "text-muted-foreground",
                    )}
                  >
                    {v === null ? tr("No data yet") : `${Math.round(v * 100)}%`}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          {tr("No readings were saved with this Call.")}
        </p>
      )}
    </Panel>
  );
}
