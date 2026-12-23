import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { Link } from "@tanstack/react-router";

import { StateBox } from "@/components/kit";
import { HIT_7D } from "@/lib/early";
import { callMarker } from "@/lib/movers";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n";
const HOUR = 3_600_000;
const DAY = 86_400_000;
const RANGES = [
  { key: "24H", ms: DAY },
  { key: "7D", ms: 7 * DAY },
  { key: "30D", ms: 30 * DAY },
  { key: "90D", ms: 90 * DAY },
  { key: "1Y", ms: 365 * DAY },
  { key: "All", ms: 0 },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const W = 600;
const H = 200;
const PAD_Y = 12;

const fmt = (n: number) => n.toLocaleString("en-US");
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${fmt(Math.abs(n))}`;
const pct = (n: number, base: number) =>
  base > 0
    ? `${n >= 0 ? "+" : "−"}${Math.abs((n / base) * 100).toFixed(n / base < 0.01 && n !== 0 ? 2 : 1)}%`
    : "";
const when = (t: number, short: boolean) =>
  new Date(t).toLocaleString(
    "en-GB",
    short
      ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }
      : { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  );
const span = (ms: number) =>
  ms < 2 * DAY
    ? `${Math.max(1, Math.round(ms / HOUR))}h`
    : `${(ms / DAY).toFixed(ms < 10 * DAY ? 1 : 0)} days`;

/**
 * Interactive star history on a true time axis. Hover, tap or use the arrow keys to read any
 * stored snapshot: its time, star count, change since the window start and since the previous
 * reading. The stretch before the first stored snapshot is hatched as unobserved, never drawn in.
 */
export type ChartCall = {
  n: number;
  called_at: string;
  stars_at_call: number;
  /** "Hit", "Miss" or "Due 28 Dec". */
  result7: string;
};

export function StarChart({
  points,
  now,
  call,
}: {
  points: { taken_at: string; stars: number }[];
  now: number;
  /** The repo's latest Call: drawn as a marker at its time, with the 7-day grade once it is in. */
  call?: ChartCall | null;
}) {
  const tr = useT();
  const [range, setRange] = useState<RangeKey>("7D");
  const [active, setActive] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const all = useMemo(
    () =>
      points
        .map((p) => ({ t: new Date(p.taken_at).getTime(), stars: p.stars }))
        .filter((p) => Number.isFinite(p.t))
        .sort((a, b) => a.t - b.t),
    [points],
  );
  const tracked = all[0]?.t ?? now;
  const spec = RANGES.find((r) => r.key === range)!;
  const start = spec.ms ? now - spec.ms : Math.min(tracked, now - HOUR);
  const inWindow = all.filter((p) => p.t >= start && p.t <= now);
  const first = inWindow[0];
  const last = inWindow[inWindow.length - 1];
  const ys = inWindow.map((p) => p.stars);
  const minY = ys.length ? Math.min(...ys) : 0;
  const maxY = ys.length ? Math.max(...ys) : 0;
  const x = (t: number) => ((t - start) / Math.max(1, now - start)) * W;
  const y = (v: number) => H - PAD_Y - ((v - minY) / Math.max(1, maxY - minY)) * (H - PAD_Y * 2);
  const coords = inWindow.map((p) => `${x(p.t).toFixed(1)},${y(p.stars).toFixed(1)}`);
  const unobserved = tracked > start ? x(tracked) : 0;
  const observedMs = first ? now - Math.max(first.t, start) : 0;
  const partial = spec.ms > 0 && tracked > start;
  const change = first && last ? last.stars - first.stars : 0;

  const idx = active != null && active < inWindow.length ? active : null;
  const pt = idx != null ? inWindow[idx] : null;
  const prev = idx != null && idx > 0 ? inWindow[idx - 1] : null;

  const pick = (clientX: number) => {
    const el = boxRef.current;
    if (!el || !inWindow.length) return;
    const r = el.getBoundingClientRect();
    const t = start + ((clientX - r.left) / Math.max(1, r.width)) * (now - start);
    let best = 0;
    for (let i = 1; i < inWindow.length; i++)
      if (Math.abs(inWindow[i]!.t - t) < Math.abs(inWindow[best]!.t - t)) best = i;
    setActive(best);
  };
  const onPointer = (e: PointerEvent<HTMLDivElement>) => pick(e.clientX);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!inWindow.length) return;
    const cur = idx ?? inWindow.length - 1;
    const next =
      e.key === "ArrowLeft"
        ? Math.max(0, cur - 1)
        : e.key === "ArrowRight"
          ? Math.min(inWindow.length - 1, cur + 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? inWindow.length - 1
              : e.key === "Escape"
                ? null
                : undefined;
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
  };

  const left = pt ? (x(pt.t) / W) * 100 : 0;
  const mark = call ? callMarker(call, HIT_7D) : null;
  const markIn = mark && mark.t >= start && mark.t <= now ? (x(mark.t) / W) * 100 : null;
  const gradeIn =
    mark && !call!.result7.startsWith("Due") && mark.gradeAt >= start && mark.gradeAt <= now
      ? (x(mark.gradeAt) / W) * 100
      : null;
  const barIn = mark && mark.bar >= minY && mark.bar <= maxY ? (y(mark.bar) / H) * 100 : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={tr("Chart range")}
          className="inline-flex flex-wrap border border-border"
        >
          {RANGES.map((r) => {
            const notYet = r.ms > 0 && tracked > now - r.ms && r.ms > 7 * DAY;
            return (
              <button
                key={r.key}
                type="button"
                aria-pressed={range === r.key}
                onClick={() => {
                  setRange(r.key);
                  setActive(null);
                }}
                title={
                  notYet
                    ? tr("Tracking began {tracked}: most of this range is not observed yet", {
                        tracked: when(tracked, false),
                      })
                    : undefined
                }
                className={cn(
                  "label-mono min-h-9 px-3 py-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-signal",
                  range === r.key
                    ? "bg-signal text-primary-foreground"
                    : "text-foreground/80 hover:text-signal",
                  notYet && range !== r.key && "text-muted-foreground",
                )}
              >
                {r.key}
                {notYet ? (
                  <span aria-hidden className="ml-1 opacity-60">
                    ·
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="label-mono text-muted-foreground">
          {inWindow.length >= 2 ? (
            <>
              <span className={cn(change > 0 ? "text-signal" : "text-foreground")}>
                {signed(change)} ★
              </span>{" "}
              {first ? <span>{pct(change, first.stars)}</span> : null} ·{" "}
              {tr("{length} readings", { length: inWindow.length })}
            </>
          ) : (
            `${inWindow.length} readings`
          )}
        </p>
      </div>

      {partial ? (
        <p className="label-mono mt-2 text-muted-foreground">
          {span(observedMs)} {tr("of {range} observed · tracking began", { range })}{" "}
          {when(tracked, false)} {tr("· the hatched part is before tracking")}
        </p>
      ) : null}

      {inWindow.length < 2 ? (
        <StateBox kind="warming" className="mt-3 h-[200px] justify-center">
          {tr("Warming up: the line appears after two readings in this window")}
        </StateBox>
      ) : (
        <div className="relative mt-3">
          <div
            ref={boxRef}
            tabIndex={0}
            role="application"
            aria-roledescription={tr("interactive chart")}
            aria-label={tr(
              "Stars over {span}: {min} to {max} across {count} readings. Use left and right arrow keys to read each snapshot.",
              {
                span: range === "All" ? tr("all tracked time") : tr("the last {range}", { range }),
                min: fmt(minY),
                max: fmt(maxY),
                count: inWindow.length,
              },
            )}
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            onKeyDown={onKey}
            onFocus={() => idx == null && setActive(inWindow.length - 1)}
            onBlur={() => setActive(null)}
            className="relative h-[200px] w-full cursor-crosshair touch-pan-y select-none border border-border bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-signal"
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              aria-hidden
            >
              <defs>
                <pattern
                  id="unobserved"
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line x1="0" y1="0" x2="0" y2="8" className="stroke-border" strokeWidth="2" />
                </pattern>
                <linearGradient id="starfill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((f) => (
                <line
                  key={f}
                  x1="0"
                  x2={W}
                  y1={H * f}
                  y2={H * f}
                  className="stroke-border"
                  strokeDasharray="2 6"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {unobserved > 1 ? (
                <rect x="0" y="0" width={unobserved} height={H} fill="url(#unobserved)" />
              ) : null}
              <polygon
                points={`${x(first!.t).toFixed(1)},${H} ${coords.join(" ")} ${x(last!.t).toFixed(1)},${H}`}
                className="text-signal"
                fill="url(#starfill)"
              />
              <polyline
                points={coords.join(" ")}
                fill="none"
                className="stroke-signal"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
              {barIn != null ? (
                <line
                  x1="0"
                  x2={W}
                  y1={y(mark!.bar)}
                  y2={y(mark!.bar)}
                  className="stroke-hot/50"
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
              {markIn != null ? (
                <line
                  x1={x(mark!.t)}
                  x2={x(mark!.t)}
                  y1="0"
                  y2={H}
                  className="stroke-hot"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
              {gradeIn != null ? (
                <line
                  x1={x(mark!.gradeAt)}
                  x2={x(mark!.gradeAt)}
                  y1="0"
                  y2={H}
                  className="stroke-hot/70"
                  strokeDasharray="2 3"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
              {pt ? (
                <line
                  x1={x(pt.t)}
                  x2={x(pt.t)}
                  y1="0"
                  y2={H}
                  className="stroke-signal/60"
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
            </svg>
            <span className="label-mono pointer-events-none absolute right-2 top-1 bg-surface/80 px-1 text-muted-foreground">
              {fmt(maxY)}
            </span>
            <span className="label-mono pointer-events-none absolute bottom-1 right-2 bg-surface/80 px-1 text-muted-foreground">
              {fmt(minY)}
            </span>
            {markIn != null ? (
              <span
                aria-hidden
                className={cn(
                  "label-mono pointer-events-none absolute top-1 bg-surface/90 px-1 text-hot",
                  markIn > 70 ? "-translate-x-[calc(100%+4px)]" : "translate-x-1",
                )}
                style={{ left: `${markIn}%` }}
              >
                {tr("Call #{n}", { n: call!.n })}
              </span>
            ) : null}
            {gradeIn != null ? (
              <span
                aria-hidden
                className={cn(
                  "label-mono pointer-events-none absolute top-6 bg-surface/90 px-1 text-hot",
                  gradeIn > 70 ? "-translate-x-[calc(100%+4px)]" : "translate-x-1",
                )}
                style={{ left: `${gradeIn}%` }}
              >
                {tr("7-day: {result}", { result: call!.result7 })}
              </span>
            ) : null}
            {barIn != null ? (
              <span
                aria-hidden
                className="label-mono pointer-events-none absolute left-2 -translate-y-full bg-surface/80 px-1 text-hot/80"
                style={{ top: `${barIn}%` }}
              >
                {tr("+10% bar {stars}", { stars: fmt(mark!.bar) })}
              </span>
            ) : null}
            {pt ? (
              <span
                aria-hidden
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal shadow-[var(--glow-signal)]"
                style={{ left: `${left}%`, top: `${(y(pt.stars) / H) * 100}%` }}
              />
            ) : null}
          </div>

          {pt ? (
            <div
              className={cn(
                "pointer-events-none absolute top-2 z-10 min-w-[11rem] border border-signal/40 bg-background/95 px-3 py-2 shadow-lg backdrop-blur",
                left > 60 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3",
              )}
              style={{ left: `${left}%` }}
            >
              <p className="label-mono text-muted-foreground">
                {when(pt.t, true)} {tr("UTC")}
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{fmt(pt.stars)} ★</p>
              <p className="label-mono mt-1 tabular-nums">
                <span className="text-muted-foreground">{tr("since window start")} </span>
                <span className={cn(pt.stars - first!.stars > 0 && "text-signal")}>
                  {signed(pt.stars - first!.stars)}
                </span>
              </p>
              {prev ? (
                <p className="label-mono tabular-nums">
                  <span className="text-muted-foreground">
                    {tr("vs previous (")}
                    {span(pt.t - prev.t)}){" "}
                  </span>
                  <span className={cn(pt.stars - prev.stars > 0 && "text-signal")}>
                    {signed(pt.stars - prev.stars)}
                  </span>
                </p>
              ) : null}
            </div>
          ) : null}

          <p className="sr-only" aria-live="polite">
            {pt
              ? tr("{t} UTC, {stars} stars, {stars2} since window start", {
                  t: when(pt.t, true),
                  stars: fmt(pt.stars),
                  stars2: signed(pt.stars - first!.stars),
                })
              : ""}
          </p>
        </div>
      )}

      {call && mark ? (
        <p className="label-mono mt-2 text-muted-foreground">
          <Link
            to="/calls/$n"
            params={{ n: String(call.n) }}
            className="text-hot underline underline-offset-4 hover:text-signal"
          >
            {tr("Call #{n}", { n: call.n })}
          </Link>{" "}
          {tr("on {day} at {stars} ★ · 7-day bar {bar} ★ (+10%) · {result}", {
            day: when(mark.t, false),
            stars: fmt(mark.stars),
            bar: fmt(mark.bar),
            result: call.result7,
          })}
          {markIn == null ? ` · ${tr("outside this range")}` : ""}
        </p>
      ) : null}

      <p className="label-mono mt-2 flex justify-between text-muted-foreground">
        <span>{when(start, range === "24H")}</span>
        <span className="hidden sm:inline">
          {inWindow.length >= 2 ? tr("Hover, tap or use ← → to read a snapshot") : ""}
        </span>
        <span>{when(now, range === "24H")}</span>
      </p>
    </div>
  );
}
