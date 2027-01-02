// Lower landing sections, each with a look of its own (2 Jan 2027): the Early Signal formula as one
// 100-point bar, sectors as a ranked bar chart, the Q-Day scanner as a four-step line and the ways
// to help as a git log. Display only: nothing here feeds a score, label or Call.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { NewTag } from "@/components/new-tag";
import { hueStyle } from "@/components/repo-bits";
import { useNum, useT } from "@/i18n";
import { PARTS, type PartKey } from "@/lib/early";
import { HELP_WAYS } from "@/lib/open-source";
import { sectorHeatQuery } from "@/lib/radar.queries";
import type { SectorHeat } from "@/lib/sector-heat";
import { fixed1 } from "@/lib/signals";
import { cn } from "@/lib/utils";

/** Segment shade by weight: the heaviest part reads brightest, so the bar is the formula. */
const shade = (w: number) => (w >= 30 ? 1 : w >= 15 ? 0.62 : 0.4);

/** The Early Signal as one 100-point bar. On wide screens each label sits under its own segment;
 *  on phones the bar stays and the parts list below it with a matching swatch. */
export function WeightBar({ copy }: { copy: Record<PartKey, string> }) {
  const tr = useT();
  const cols = PARTS.map((p) => `${p.weight}fr`).join(" ");
  return (
    <figure className="min-w-0">
      <figcaption className="label-mono mb-3 flex justify-between text-muted-foreground">
        <span>{tr("Early Signal")}</span>
        <bdi className="num" dir="ltr">
          0–100
        </bdi>
      </figcaption>
      <div
        className="weight-bar grid h-12 gap-0.5 sm:h-14"
        style={{ gridTemplateColumns: cols }}
        aria-hidden="true"
      >
        {PARTS.map((p) => (
          <span
            key={p.key}
            className="flex items-center justify-start bg-signal px-2 text-background"
            style={{ opacity: shade(p.weight) } as CSSProperties}
          >
            <span className="num-display text-base sm:text-xl">{p.weight}</span>
          </span>
        ))}
      </div>
      <ol
        className="weight-legend mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-3 lg:gap-0.5 lg:[grid-template-columns:var(--cols)]"
        style={{ "--cols": cols } as CSSProperties}
      >
        {PARTS.map((p) => (
          <li
            key={p.key}
            className="grid grid-cols-[0.75rem_minmax(0,1fr)] gap-x-3 lg:block lg:border-s lg:border-border lg:ps-2 lg:pe-3"
          >
            <span
              className="mt-1 block size-3 bg-signal lg:hidden"
              style={{ opacity: shade(p.weight) }}
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="flex items-baseline gap-2 font-sans text-sm font-bold uppercase">
                {tr(p.label)}
                <span className="num text-signal lg:sr-only">{p.weight}</span>
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">{tr(copy[p.key])}</span>
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** Sectors as a ranked bar chart: median momentum as the bar (scaled to the top sector, as the
 *  caption says), rising share and loudest repo beside it. Each row opens the sector page. */
export function SectorLeague({ limit = 8, fallback }: { limit?: number; fallback: ReactNode }) {
  const tr = useT();
  const num = useNum();
  const { data } = useQuery(sectorHeatQuery);
  const heat: SectorHeat[] = (data?.heat ?? []).slice(0, limit);
  if (heat.length === 0) return <>{fallback}</>;
  const top = Math.max(0, ...heat.map((s) => s.median)) || 1;
  return (
    <div className="card mt-8 min-w-0 overflow-hidden">
      <div
        className="league-row label-mono border-b border-border py-2 text-muted-foreground"
        aria-hidden="true"
      >
        <span>#</span>
        <span>{tr("Sector")}</span>
        <span className="max-md:hidden">{tr("Median momentum")}</span>
        <span className="text-end">{tr("Rising 24h")}</span>
        <span className="max-lg:hidden">{tr("Loudest repo")}</span>
      </div>
      <ol aria-label={tr("Sectors ranked by median momentum")}>
        {heat.map((s, i) => {
          const w = s.median > 0 ? Math.max(2, (s.median / top) * 100) : 0;
          return (
            <li key={s.sector} style={hueStyle(s.sector)}>
              <Link
                to="/sector/$name"
                params={{ name: s.sector }}
                className="league-row group min-h-12 border-b border-border/60 py-2.5 transition-colors last:border-b-0 hover:bg-accent"
              >
                <span
                  className={cn("num text-sm", i === 0 ? "text-signal" : "text-muted-foreground")}
                >
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="hue-text truncate font-sans text-sm font-bold uppercase">
                      {s.sector}
                    </span>
                    <NewTag sector={s.sector} className="text-signal" />
                  </span>
                  {/* Phones: the bar sits under the name instead of in its own column. */}
                  <span className="track relative mt-1.5 block h-1.5 md:hidden" aria-hidden="true">
                    <span className="hue-bg block h-full opacity-80" style={{ width: `${w}%` }} />
                  </span>
                </span>
                <span className="flex items-center gap-3 max-md:hidden">
                  <span className="track relative block h-2 flex-1" aria-hidden="true">
                    <span
                      className="hue-bg block h-full opacity-80 group-hover:opacity-100"
                      style={{ width: `${w}%` }}
                    />
                  </span>
                  <span className="num w-10 text-end text-sm">{s.median.toFixed(1)}</span>
                </span>
                <span className="num text-end text-sm">
                  {s.measured > 0 ? (
                    <>
                      {num(s.rising)}
                      <span className="text-xs text-muted-foreground">/{num(s.measured)}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                  <span className="sr-only">
                    {" "}
                    {tr("Median momentum")} {s.median.toFixed(1)}
                  </span>
                </span>
                <span className="min-w-0 truncate font-mono text-xs text-muted-foreground max-lg:hidden">
                  {s.loudest ? (
                    <>
                      <bdi>
                        {s.loudest.owner}/{s.loudest.name}
                      </bdi>{" "}
                      · {fixed1(s.loudest.momentum)}
                    </>
                  ) : (
                    "—"
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="label-mono border-t border-border px-4 py-2 text-muted-foreground">
        {tr("Bars are relative to the top sector ({value} of 100).", { value: top.toFixed(1) })}
      </p>
    </div>
  );
}

/** The scanner's four checks on one line, joined like the Roadmap rail. Vertical on phones. */
export function ScanPipeline({ steps }: { steps: readonly (readonly [string, string])[] }) {
  const tr = useT();
  return (
    <ol className="scan-pipe mt-10 grid grid-cols-1 gap-6 lg:grid-cols-4 lg:gap-4">
      {steps.map(([title, text], i) => (
        <li key={title} className="scan-step relative ps-8 lg:ps-0 lg:pt-8">
          <span className="scan-dot" data-first={i === 0 || undefined} aria-hidden="true" />
          <p className="label-mono text-muted-foreground">{tr("Step {n}", { n: i + 1 })}</p>
          <h3 className="mt-1 font-sans text-base font-bold uppercase">{tr(title)}</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">{tr(text)}</p>
        </li>
      ))}
    </ol>
  );
}

/** GitHub-style labels, kept as code tokens like the repo's own issue labels. */
const TYPE = ["good-first-issue", "bug", "feature", "docs", "security", "guide"];

/** The ways to help as a git log: a branch line, one node per way, its GitHub label as a tag.
 *  No made-up commit hashes: the rows are ways to help, not commits. */
export function HelpLog() {
  const tr = useT();
  return (
    <ol className="help-log card relative py-2">
      {HELP_WAYS.map((w, i) => {
        const inner = (
          <>
            <span className="help-node" aria-hidden="true" />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-sans text-sm font-bold">{tr(w.title)}</span>
                <span className="label-mono border border-border px-1.5 text-signal">
                  {TYPE[i]}
                </span>
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{tr(w.text)}</span>
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-signal" aria-hidden="true" />
          </>
        );
        const cls = "help-row group min-h-14 py-3 transition-colors hover:bg-accent";
        return (
          <li key={w.title}>
            {w.href === "/roadmap" ? (
              <Link to="/roadmap" className={cls}>
                {inner}
              </Link>
            ) : (
              <a href={w.href} target="_blank" rel="noreferrer" className={cls}>
                {inner}
              </a>
            )}
          </li>
        );
      })}
    </ol>
  );
}
