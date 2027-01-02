// Sector history as lines over time: up to four sectors, one reading at a time. Hover, tap or use
// the arrow keys to read a day. Days with no reading are gaps, never drawn in, and the numbers
// table below says the same as the lines.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";

import { StateBox, T } from "@/components/kit";
import { SectionLabel } from "@/components/repo-bits";
import { useI18n, useNum, useT } from "@/i18n";
import { formatNumber } from "@/i18n/number";
import {
  CLOSE_ONLY,
  defaultSectors,
  firstCloseDay,
  HISTORY_METRICS,
  historyDays,
  series,
  type HistoryMetric,
  type SectorDayRow,
} from "@/lib/sector-history";
import { MAX_COMPARE } from "@/lib/sector-intel";
import { SECTOR_NAMES } from "@/lib/sectors";
import { cn } from "@/lib/utils";
import { dailyPct } from "@/lib/small-pct";

// Signal green and Breakout pink keep their meaning, so no line uses them.
const COLORS = ["var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--foreground)"];
const DASH = ["", "6 3", "2 3", "10 3 2 3"];

/** The chart is drawn at its real size, so its 11px labels stay 11px on every screen. */
const W_START = 600;
const H_PHONE = 200;
const H_WIDE = 260;
const PAD_L = 44;
const PAD_R = 8;
const PAD_T = 10;
const PAD_B = 24;

export const HISTORY_LABELS: Record<HistoryMetric, string> = {
  gained: "Stars gained per day",
  growth: "Median daily growth",
  momentum: "Median momentum",
  rising: "Share climbing or breaking out",
};

const NOTES: Record<HistoryMetric, string> = {
  gained:
    "Stars each sector's repos gained that day, from their last stored reading of the day against the day before. Lost stars don't cancel gains.",
  growth:
    "The typical repo's star growth that day, in percent. Needs at least 3 repos with readings on both days.",
  momentum: "Momentum of the sector's typical repo at the day's close, 0 to 100.",
  rising: "Share of the sector's repos labelled Climbing or Breakout at the day's close.",
};

function dayLabel(day: string, tag: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(tag, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function valueText(v: number | null, m: HistoryMetric, tag: string): string {
  if (v === null) return "—";
  if (m === "gained") return formatNumber(v, tag);
  if (m === "momentum") return v.toFixed(1);
  if (m === "rising") return `${Math.round(v)}%`;
  return dailyPct(v);
}

export function SectorHistoryChart({
  rows,
  metric,
  selected,
  only,
  onMetric,
  className = "mt-8",
}: {
  rows: SectorDayRow[];
  metric: HistoryMetric;
  selected: string[];
  /** On a sector's own page: draw just this sector, with no compare picker. */
  only?: string;
  /** With `only`: the reading is picked in place rather than in the /sectors address. */
  onMetric?: (m: HistoryMetric) => void;
  className?: string;
}) {
  const tr = useT();
  const num = useNum();
  const { tag } = useI18n();
  const days = useMemo(() => historyDays(rows), [rows]);
  const picked = selected.length > 0;
  const sectors = useMemo(
    () => (only ? [only] : picked ? selected : defaultSectors(rows, MAX_COMPARE)),
    [only, picked, selected, rows],
  );
  const lines = useMemo(
    () => sectors.map((s) => ({ sector: s, points: series(rows, s, metric, days) })),
    [sectors, rows, metric, days],
  );
  const closeFrom = firstCloseDay(rows);
  const backfillTo = useMemo(() => {
    let last: string | null = null;
    for (const r of rows) if (r.source === "backfill" && (!last || r.day > last)) last = r.day;
    return last;
  }, [rows]);
  const [at, setAt] = useState<number | null>(null);
  const [W, setW] = useState(W_START);
  const ro = useRef<ResizeObserver | null>(null);
  // Measures the chart box whenever it mounts (it only exists while there is data to draw).
  const measure = useCallback((el: HTMLDivElement | null) => {
    ro.current?.disconnect();
    ro.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    ro.current = new ResizeObserver(([e]) => {
      const w = Math.round(e?.contentRect.width ?? 0);
      if (w > 0) setW(w);
    });
    ro.current.observe(el);
  }, []);
  useEffect(() => () => ro.current?.disconnect(), []);
  const H = W < 640 ? H_PHONE : H_WIDE;
  const cur = useSearch({ from: "/sectors", shouldThrow: false }) ?? {};

  const values = lines.flatMap((l) => l.points.map((p) => p.value)).filter((v) => v !== null);
  const hasData = values.length > 0;
  let lo = Math.min(0, ...values);
  let hi = Math.max(0, ...values);
  if (metric === "momentum" || metric === "rising") {
    lo = 0;
    hi = Math.max(hi, 10);
  }
  if (hi === lo) hi = lo + 1;
  const x = (i: number) =>
    days.length <= 1
      ? (PAD_L + W - PAD_R) / 2
      : PAD_L + (i / (days.length - 1)) * (W - PAD_L - PAD_R);
  const y = (v: number) => PAD_T + (1 - (v - lo) / (hi - lo)) * (H - PAD_T - PAD_B);
  const ticks = [hi, (hi + lo) / 2, lo];
  const tickText = (v: number) =>
    metric === "gained"
      ? formatNumber(Math.floor(v), tag)
      : metric === "growth"
        ? `${v.toFixed(Math.abs(hi - lo) < 2 ? 1 : 0)}%`
        : metric === "rising"
          ? `${Math.round(v)}%`
          : v.toFixed(0);

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    if (days.length === 0) return;
    const i = Math.round(((px - PAD_L) / (W - PAD_L - PAD_R)) * (days.length - 1));
    setAt(Math.max(0, Math.min(days.length - 1, i)));
  };
  const keys = (e: KeyboardEvent<SVGSVGElement>) => {
    if (days.length === 0) return;
    const cur = at ?? days.length - 1;
    if (e.key === "ArrowLeft") setAt(Math.max(0, cur - 1));
    else if (e.key === "ArrowRight") setAt(Math.min(days.length - 1, cur + 1));
    else if (e.key === "Home") setAt(0);
    else if (e.key === "End") setAt(days.length - 1);
    else if (e.key === "Escape") setAt(null);
    else return;
    e.preventDefault();
  };
  const shown = at ?? days.length - 1;
  const readDay = days[shown];

  const others = SECTOR_NAMES.filter((s) => !sectors.includes(s));
  const selParam = (list: string[]) => (list.length > 0 ? list : undefined);

  return (
    <section className={className} aria-labelledby="sector-history-h">
      {only ? (
        <SectionLabel>
          <span id="sector-history-h">{tr("Day by day in {name}", { name: only })}</span>
        </SectionLabel>
      ) : (
        <h2 id="sector-history-h" className="font-sans text-base font-bold uppercase">
          {tr("Sector history")}
        </h2>
      )}
      <div className={cn(T.bar, "mt-3")}>
        <nav aria-label={tr("History reading")}>
          <ul className="flex flex-wrap gap-1.5">
            {HISTORY_METRICS.map((m) => (
              <li key={m}>
                {only ? (
                  <button
                    type="button"
                    onClick={() => onMetric?.(m)}
                    aria-pressed={metric === m}
                    className={cn(
                      "chip min-h-11 md:min-h-9",
                      metric === m && "is-on border-signal",
                    )}
                  >
                    {tr(HISTORY_LABELS[m])}
                  </button>
                ) : (
                  <Link
                    to="/sectors"
                    search={{ ...cur, view: "chart", hm: m === "gained" ? undefined : m }}
                    replace
                    resetScroll={false}
                    aria-current={metric === m ? "true" : undefined}
                    className={cn("chip min-h-9", metric === m && "is-on border-signal")}
                  >
                    {tr(HISTORY_LABELS[m])}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {only ? null : (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="label-mono text-muted-foreground">
              {picked ? tr("Comparing") : tr("Most stars gained, last 7 days")}
            </span>
            {sectors.map((s, i) => (
              <span key={s} className="chip min-h-9 gap-2">
                <svg width="18" height="6" aria-hidden="true">
                  <line
                    x1="0"
                    y1="3"
                    x2="18"
                    y2="3"
                    stroke={COLORS[i]}
                    strokeWidth="2.5"
                    strokeDasharray={DASH[i]}
                  />
                </svg>
                <span>{s}</span>
                {sectors.length > 1 ? (
                  <Link
                    to="/sectors"
                    search={{
                      ...cur,
                      view: "chart",
                      sel: selParam(sectors.filter((o) => o !== s)),
                    }}
                    replace
                    resetScroll={false}
                    aria-label={tr("Remove {sector}", { sector: s })}
                    className="-mr-1 inline-flex min-h-6 min-w-6 items-center justify-center text-muted-foreground hover:text-foreground"
                  >
                    ×
                  </Link>
                ) : null}
              </span>
            ))}
            {sectors.length < MAX_COMPARE ? <AddSector others={others} sectors={sectors} /> : null}
          </div>
        )}
      </div>

      {!hasData ? (
        <StateBox kind="warming" className="mt-4">
          {CLOSE_ONLY.has(metric)
            ? closeFrom
              ? tr("No readings for these sectors yet.")
              : tr(
                  "Momentum and signals were never saved before recording began, so this history starts from the first day read at its close, shortly after midnight UTC. Star history is already here.",
                )
            : tr("No readings for these sectors yet.")}
        </StateBox>
      ) : (
        <div className="card mt-4 p-3 sm:p-4">
          <p className="label-mono text-muted-foreground" aria-live="polite">
            {readDay ? dayLabel(readDay, tag) : null}
            {lines.map((l, i) => (
              <span key={l.sector} className="ml-3 inline-block" style={{ color: COLORS[i] }}>
                {l.sector}: {valueText(l.points[shown]?.value ?? null, metric, tag)}
              </span>
            ))}
          </p>
          <div ref={measure} className="mt-2">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              width={W}
              height={H}
              className="block h-auto w-full touch-pan-y focus:outline-none focus-visible:ring-2 focus-visible:ring-signal"
              role="img"
              tabIndex={0}
              aria-label={tr(
                "{metric} by day for {sectors}. Use the arrow keys to read each day.",
                {
                  metric: tr(HISTORY_LABELS[metric]),
                  sectors: sectors.join(", "),
                },
              )}
              onPointerMove={pick}
              onPointerDown={pick}
              onPointerLeave={() => setAt(null)}
              onKeyDown={keys}
            >
              {ticks.map((t, i) => (
                <g key={i}>
                  <line
                    x1={PAD_L}
                    x2={W - PAD_R}
                    y1={y(t)}
                    y2={y(t)}
                    stroke="var(--border)"
                    strokeDasharray={i === 1 ? "2 4" : undefined}
                  />
                  <text
                    x={PAD_L - 6}
                    y={y(t) + 3}
                    textAnchor="end"
                    className="fill-muted-foreground font-mono text-[11px]"
                  >
                    {tickText(t)}
                  </text>
                </g>
              ))}
              {lo < 0 ? (
                <line
                  x1={PAD_L}
                  x2={W - PAD_R}
                  y1={y(0)}
                  y2={y(0)}
                  stroke="var(--muted-foreground)"
                />
              ) : null}
              {[0, Math.floor((days.length - 1) / 2), days.length - 1]
                .filter((v, i, a) => a.indexOf(v) === i && days[v])
                .map((i) => (
                  <text
                    key={i}
                    x={x(i)}
                    y={H - 6}
                    textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"}
                    className="fill-muted-foreground font-mono text-[11px]"
                  >
                    {dayLabel(days[i]!, tag)}
                  </text>
                ))}
              {readDay ? (
                <line
                  x1={x(shown)}
                  x2={x(shown)}
                  y1={PAD_T}
                  y2={H - PAD_B}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="2 3"
                />
              ) : null}
              {lines.map((l, i) => (
                <g key={l.sector}>
                  <path
                    d={pathOf(
                      l.points.map((p) => p.value),
                      x,
                      y,
                    )}
                    fill="none"
                    stroke={COLORS[i]}
                    strokeWidth="2"
                    strokeDasharray={DASH[i]}
                    strokeLinejoin="round"
                  />
                  {l.points.map((p, j) =>
                    p.value !== null && (j === shown || days.length <= 31) ? (
                      <circle
                        key={j}
                        cx={x(j)}
                        cy={y(p.value)}
                        r={j === shown ? 3.5 : 1.8}
                        fill={COLORS[i]}
                      />
                    ) : null,
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>
      )}

      <p className="mt-3 text-xs text-muted-foreground">{tr(NOTES[metric])}</p>
      {backfillTo && !CLOSE_ONLY.has(metric) ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {tr(
            "Days up to {day} were filled in later from stored star readings, with repos grouped by the sector they're in today.",
            { day: dayLabel(backfillTo, tag) },
          )}
        </p>
      ) : null}
      {closeFrom && CLOSE_ONLY.has(metric) ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {tr("Recorded from {day}. Earlier days were never saved, so they stay empty.", {
            day: dayLabel(closeFrom, tag),
          })}
        </p>
      ) : null}

      {only ? (
        <p className="mt-3">
          <Link
            to="/sectors"
            search={{ view: "chart", sel: [only], hm: metric === "gained" ? undefined : metric }}
            className="btn-ghost inline-flex min-h-11 items-center md:min-h-9"
          >
            {tr("Compare {name} with other sectors", { name: only })} →
          </Link>
        </p>
      ) : null}
      {hasData ? (
        <details className="mt-1">
          <summary className="label-mono cursor-pointer py-3.5 text-muted-foreground hover:text-foreground">
            {tr("Show as numbers")}
          </summary>
          <div className="card mt-2 overflow-x-auto">
            <table className={T.table}>
              <thead>
                <tr className={T.headRow}>
                  <th scope="col" className={T.th}>
                    {tr("Day")}
                  </th>
                  {sectors.map((s) => (
                    <th key={s} scope="col" className={T.thNum}>
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...days].reverse().map((d) => {
                  const i = days.indexOf(d);
                  return (
                    <tr key={d} className={T.row}>
                      <th
                        scope="row"
                        className={cn(T.td, "whitespace-nowrap text-left font-normal")}
                      >
                        {dayLabel(d, tag)}
                      </th>
                      {lines.map((l) => {
                        const p = l.points[i];
                        return (
                          <td key={l.sector} className={T.tdNum}>
                            {valueText(p?.value ?? null, metric, tag)}
                            {metric === "gained" && p?.row ? (
                              <span className="ml-1 text-muted-foreground">
                                ({tr("{n} measured", { n: num(p.row.stars_measured) })})
                              </span>
                            ) : null}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </section>
  );
}

function AddSector({ others, sectors }: { others: string[]; sectors: string[] }) {
  const tr = useT();
  const navigate = useNavigate();
  const cur = useSearch({ from: "/sectors" });
  return (
    <>
      <label className="sr-only" htmlFor="sector-history-add">
        {tr("Add a sector")}
      </label>
      <select
        id="sector-history-add"
        className="field label-mono min-h-11 px-2 md:min-h-9"
        value=""
        onChange={(e) => {
          const v = e.target.value;
          if (!v) return;
          void navigate({
            to: "/sectors",
            search: { ...cur, view: "chart", sel: [...sectors, v] },
            replace: true,
            resetScroll: false,
          });
        }}
      >
        <option value="">{tr("Add a sector")}</option>
        {others.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </>
  );
}

/** A line through each run of days with a value; a missing day breaks it. */
export function pathOf(
  values: (number | null)[],
  x: (i: number) => number,
  y: (v: number) => number,
): string {
  let d = "";
  let pen = false;
  values.forEach((v, i) => {
    if (v === null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    pen = true;
  });
  return d;
}
