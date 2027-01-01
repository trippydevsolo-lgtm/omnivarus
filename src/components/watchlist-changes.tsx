// "Since your last visit": what moved on the watchlist, worked out on this device only.
import { Link } from "@tanstack/react-router";
import { Count } from "@/components/count";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Panel } from "@/components/kit";
import type { RepoRow } from "@/lib/radar.queries";
import {
  alertsOf,
  diffSnapshot,
  isAlert,
  readSnapshot,
  takeSnapshot,
  writeSnapshot,
  type RepoChange,
  type Snapshot,
} from "@/lib/watchlist-diff";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

function Delta({ value, unit }: { value: number; unit: string }) {
  if (value === 0) return null;
  const up = value > 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span
      className={cn("label-mono inline-flex items-center gap-1", up ? "text-signal" : "text-warn")}
    >
      <Icon className="size-3" aria-hidden="true" />
      <span className="sr-only">{up ? "up" : "down"} </span>
      <Count n={Math.abs(value)} /> {unit}
    </span>
  );
}

function ChangeRow({ c }: { c: RepoChange }) {
  const tr = useT();
  const [owner = "", name = ""] = c.full_name.split("/");
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-3 last:border-b-0">
      <Link
        to="/repo/$owner/$name"
        params={{ owner, name }}
        className="min-w-0 font-mono text-sm break-words [overflow-wrap:anywhere] hover:text-signal"
      >
        {c.full_name}
      </Link>
      {isAlert(c) ? <span className="tag">{tr("Alert")}</span> : null}
      {c.isNew ? (
        <span className="label-mono text-muted-foreground">{tr("new on your list")}</span>
      ) : (
        <>
          <Delta value={c.starsDelta} unit="stars" />
          {Math.abs(c.momentumDelta) >= 1 ? (
            <span className="label-mono text-muted-foreground">
              {tr("momentum")} {c.momentumDelta > 0 ? "+" : "−"}
              {Math.abs(c.momentumDelta).toFixed(1)}
            </span>
          ) : null}
          {c.labelFrom !== c.labelTo ? (
            <span className="label-mono">
              <span className="text-muted-foreground">{c.labelFrom}</span>
              <span aria-hidden="true"> → </span>
              <span className="sr-only"> {tr("changed to")} </span>
              <span className={c.labelTo === "FLAGGED" ? "text-warn" : "text-signal"}>
                {c.labelTo}
              </span>
            </span>
          ) : null}
          {c.earlyFrom !== c.earlyTo ? (
            <span className="label-mono text-muted-foreground">
              {tr("Early")} {c.earlyFrom ?? "warming"} → {c.earlyTo ?? "warming"}
            </span>
          ) : null}
        </>
      )}
    </li>
  );
}

export function WatchlistChanges({ repos }: { repos: RepoRow[] }) {
  const tr = useT();
  // Read once per visit, so the panel keeps showing changes until "Mark all seen".
  const [prev, setPrev] = useState<Snapshot | null | undefined>(undefined);
  useEffect(() => setPrev(readSnapshot()), []);

  // First visit on this device: start the snapshot quietly.
  useEffect(() => {
    if (prev === null && repos.length > 0) {
      const s = takeSnapshot(repos);
      writeSnapshot(s);
      setPrev(s);
    }
  }, [prev, repos]);

  // Alerts (signal label changes) first, then the biggest movers.
  const changes = useMemo(() => {
    if (!prev) return [];
    const all = diffSnapshot(prev, repos);
    const alerts = alertsOf(all);
    return [...alerts, ...all.filter((c) => !alerts.includes(c))];
  }, [prev, repos]);
  const alertCount = changes.filter(isAlert).length;
  if (!prev || repos.length === 0) return null;

  const markSeen = () => {
    const s = takeSnapshot(repos);
    writeSnapshot(s);
    setPrev(s);
  };

  return (
    <Panel
      title={tr("Since {at}", { at: when(prev.at) })}
      className="mt-10"
      docs="watchlist-changes"
      docsLabel={tr("How this is worked out")}
      note={tr(
        "Compared with the numbers this device saw last time you marked them seen. Kept in this browser only.",
      )}
    >
      {changes.length === 0 ? (
        <p className="label-mono text-muted-foreground" aria-live="polite">
          {tr("Nothing moved on your watchlist since then.")}
        </p>
      ) : (
        <>
          <p className="text-sm" aria-live="polite">
            {changes.length} {changes.length === 1 ? "repo" : "repos"} {tr("changed.")}
            {alertCount > 0 ? (
              <>
                {" "}
                {alertCount === 1
                  ? tr("1 alert: a signal label changed.")
                  : tr("{count} alerts: signal labels changed.", { count: alertCount })}
              </>
            ) : null}
          </p>
          <ul className="card mt-3">
            {changes.slice(0, 12).map((c) => (
              <ChangeRow key={c.full_name} c={c} />
            ))}
          </ul>
          {changes.length > 12 ? (
            <p className="label-mono mt-2 text-muted-foreground">
              +{changes.length - 12} {tr("more, see the list below.")}
            </p>
          ) : null}
          <button type="button" onClick={markSeen} className="btn-line mt-4">
            {tr("Mark all seen")}
          </button>
        </>
      )}
    </Panel>
  );
}
