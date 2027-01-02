// Landing page effects: chapter markers, the chapter rail, reveal-on-scroll, count-ups,
// the cursor spotlight on cards and the builder graph sketch. All decorative: with no
// JavaScript, no IntersectionObserver or reduced motion on, the page shows as is.
import { useEffect, useRef, useState } from "react";

import {
  chapterAnchor,
  chapterNumber,
  CHAPTERS,
  countAt,
  stagger,
  type ChapterId,
} from "@/lib/landing-fx";

import { useT } from "@/i18n";
const REDUCE = "(prefers-reduced-motion: reduce)";
const reduced = () => typeof window !== "undefined" && window.matchMedia(REDUCE).matches;
const canObserve = () => typeof window !== "undefined" && "IntersectionObserver" in window;

/** A number that counts up from 0 the first time it scrolls into view. Screen readers get the final value. */
export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !canObserve()) return;
    // The observer's first report says whether the number starts on screen, without measuring
    // layout here: on screen it stays as is, below the fold it resets to 0 and counts up later.
    let first = true;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (first) {
          first = false;
          if (e?.isIntersecting) {
            io.disconnect();
            return;
          }
          setShown(0);
          return;
        }
        if (!e?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          const p = (t - t0) / duration;
          setShown(countAt(value, p));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      setShown(value);
    };
  }, [value, duration]);
  return (
    <span ref={ref}>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}

/** Desktop rail of chapter dots on the left edge; the one you are reading lights up. */
export function ChapterRail() {
  const tr = useT();
  const [present, setPresent] = useState<ChapterId[]>([]);
  const [active, setActive] = useState<ChapterId | null>(null);
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]"));
    setPresent(els.map((el) => el.getAttribute("data-chapter") as ChapterId));
    if (!canObserve()) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting)
            setActive((e.target as HTMLElement).getAttribute("data-chapter") as ChapterId);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  if (present.length === 0) return null;
  const activeIndex = active ? present.indexOf(active) : -1;
  return (
    <nav
      aria-label={tr("Page chapters")}
      className="fixed start-1 top-1/2 z-30 hidden -translate-y-1/2 flex-col lg:flex"
    >
      {CHAPTERS.filter((c) => present.includes(c.id)).map((c, i) => {
        const on = c.id === active;
        return (
          <a
            key={c.id}
            href={`#${chapterAnchor(c.id)}`}
            aria-current={on ? "location" : undefined}
            className="group relative flex size-6 items-center justify-center focus-visible:outline-none"
          >
            <span
              className={`block w-1 transition-all duration-300 group-focus-visible:ring-2 group-focus-visible:ring-signal ${on ? "h-5 bg-signal glow-signal" : i < activeIndex ? "h-2 bg-signal/50" : "h-2 bg-border group-hover:bg-muted-foreground"}`}
            />
            <span className="label-mono pointer-events-none absolute start-7 whitespace-nowrap overlay px-2 py-1 text-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {chapterNumber(c.id)} · {tr(c.label)}
            </span>
            <span className="sr-only">{`${chapterNumber(c.id)} ${tr(c.label)}`}</span>
          </a>
        );
      })}
    </nav>
  );
}

const NODES: [number, number][] = [
  [14, 52],
  [58, 18],
  [96, 58],
  [140, 26],
  [186, 60],
  [210, 16],
  [52, 82],
];
const EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 6],
  [6, 2],
  [2, 3],
  [1, 3],
  [3, 4],
  [3, 5],
  [4, 5],
];

/** A small builder graph whose lines draw themselves when the Builders chapter arrives. */
export function GraphSketch({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 224 96" className={`fx-graph ${className}`} aria-hidden="true">
      {EDGES.map(([a, b], i) => (
        <path
          key={`${a}-${b}`}
          d={`M${NODES[a]![0]} ${NODES[a]![1]}L${NODES[b]![0]} ${NODES[b]![1]}`}
          pathLength={1}
          className="fx-edge"
          style={stagger(i)}
        />
      ))}
      {NODES.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i === 3 ? 5 : 3.5}
          className="fx-node"
          style={stagger(i)}
        />
      ))}
    </svg>
  );
}

const RINGS = [90, 180, 270, 360, 450, 540];
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

/**
 * The hero's and the closing section's backdrop: radar rings, a crosshair and bearing ticks drawn
 * in one colour, with one sweep that turns once and fades. Under 2 KB of markup, no image to
 * download, no script; the sweep is a transform only and is left out when motion is reduced.
 */
export function RadarBackdrop({ placement = "top" }: { placement?: "top" | "end" }) {
  return (
    <div className="fx-radar" data-place={placement} aria-hidden="true">
      <div className="fx-radar-scope">
        <svg viewBox="-600 -600 1200 1200" fill="none" stroke="currentColor">
          {RINGS.map((r, i) => (
            <circle key={r} r={r} strokeWidth={i === RINGS.length - 1 ? 1.5 : 1} />
          ))}
          <path d="M-600 0H600M0 -600V600" strokeWidth={1} />
          <path
            d={TICKS.map((a) => {
              const rad = (a * Math.PI) / 180;
              const inner = a % 30 === 0 ? 520 : 532;
              const x1 = Math.round(Math.cos(rad) * inner);
              const y1 = Math.round(Math.sin(rad) * inner);
              const x2 = Math.round(Math.cos(rad) * 540);
              const y2 = Math.round(Math.sin(rad) * 540);
              return `M${x1} ${y1}L${x2} ${y2}`;
            }).join("")}
            strokeWidth={1}
          />
        </svg>
        <span className="fx-radar-sweep" />
      </div>
    </div>
  );
}
