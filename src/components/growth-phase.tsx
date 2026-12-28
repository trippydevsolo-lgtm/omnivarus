import { Link } from "@tanstack/react-router";

import { docsTo } from "@/lib/docs-topics";
import { PHASE_LABEL, PHASE_MIN_DAYS, growthPhase } from "@/lib/growth-phase";
import { useNum, useT } from "@/i18n";

/** One measured line under the dossier star chart. Display-only: no score, Call or flag uses it. */
export function GrowthPhaseLine({
  points,
  now,
}: {
  points: { taken_at: string; stars: number }[];
  now: number;
}) {
  const tr = useT();
  const fmt = useNum();
  const r = growthPhase(points, now);
  let text: string;
  if (r.phase === null) {
    text =
      r.reason === "few-days"
        ? tr("Not enough full days of readings yet ({have} of {need})", {
            have: r.have,
            need: PHASE_MIN_DAYS,
          })
        : r.reason === "few-stars"
          ? tr("Too few stars a day to read a phase")
          : tr("No clear phase");
  } else {
    const d = r.detail;
    const why =
      d.kind === "spike"
        ? tr("yesterday's gain was {ratio}× its usual day", { ratio: d.ratio.toFixed(1) })
        : d.kind === "cooling"
          ? tr("daily gain fell on {falls} of the last {of} days, {from} → {to} ★ a day", {
              falls: d.falls,
              of: d.of,
              from: fmt(d.from),
              to: fmt(d.to),
            })
          : d.kind === "steady"
            ? tr("daily gain stayed within {within}% of its usual level for {days} days", {
                within: Math.round(d.within),
                days: d.days,
              })
            : tr("daily gain rose two days running after cooling, {from} → {to} ★ a day", {
                from: fmt(d.from),
                to: fmt(d.to),
              });
    text = `${tr(PHASE_LABEL[r.phase])} · ${why}`;
  }
  return (
    <p className="label-mono mt-2 text-muted-foreground" data-testid="growth-phase">
      <span className="text-foreground">{tr("Growth phase")}:</span>{" "}
      <span className={r.phase ? "text-signal" : undefined}>{text}</span> ·{" "}
      <Link {...docsTo("snapshots")} className="underline underline-offset-4 hover:text-signal">
        {tr("full UTC days only, not a score")}
      </Link>
    </p>
  );
}
