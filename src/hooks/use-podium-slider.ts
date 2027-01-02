import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/** Every size shows 2 · 1 · 3 like a podium; the DOM (and screen readers) keep the order 1, 2, 3. */
export const PODIUM_ORDER = ["order-2", "order-1", "order-3"] as const;
/** Ranks (0-based) in the order they sit on screen: #2, #1, #3. */
export const SCREEN_ORDER = [1, 0, 2] as const;

/**
 * Slider state shared by the podium bands (Top 3 blips, Q-Day top 3). Below lg the cards sit
 * 2 · 1 · 3 in a scroll-snap row; #1 starts in the middle and the card nearest the middle is "active".
 */
export function usePodiumSlider(count: number) {
  const track = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const pick = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const mid = box.left + box.width / 2;
      let best = -1;
      let dist = Infinity;
      el.querySelectorAll<HTMLElement>("[data-i]").forEach((c) => {
        const r = c.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mid);
        if (d < dist) {
          dist = d;
          best = Number(c.dataset["i"] ?? 0);
        }
      });
      if (best >= 0) setActive(best);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(pick);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [count]);

  const screen = SCREEN_ORDER.filter((i) => i < count);

  const show = useCallback((i: number, smooth: boolean) => {
    const el = track.current;
    const card = el?.querySelector<HTMLElement>(`[data-i="${i}"]`);
    if (!el || !card) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const box = el.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const left = el.scrollLeft + c.left - box.left - (box.width - c.width) / 2;
    if (typeof el.scrollTo === "function") {
      el.scrollTo({ left, behavior: smooth && !reduce ? "smooth" : "auto" });
    } else {
      el.scrollLeft = left;
    }
    setActive(i);
  }, []);

  useEffect(() => {
    if (count > 1) show(0, false);
  }, [count, show]);

  const step = (d: number) => {
    const n = screen.length;
    if (n === 0) return;
    const pos = Math.max(0, screen.indexOf(active as 0 | 1 | 2));
    const next = screen[(pos + d + n) % n];
    if (next !== undefined) show(next, true);
  };

  return { track, active, screen, show, step };
}

/** Track classes for a podium row: slider with end spacers below lg, 2 · 1 · 3 grid from lg. */
// Below lg the neighbours peek in at the edges; the mask fades them out so their cut-off text
// ("/liboqs", "plemented") doesn't read, while the peek still says "swipe". Symmetric, so RTL is fine.
export const PODIUM_TRACK =
  "[mask-image:linear-gradient(to_right,transparent_1%,#000_7%,#000_93%,transparent_99%)] sm:[mask-image:linear-gradient(to_right,transparent_4%,#000_20%,#000_80%,transparent_96%)] lg:[mask-image:none] no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pt-7 before:shrink-0 before:content-[''] before:w-[calc(7%-1rem)] after:order-last after:shrink-0 after:content-[''] after:w-[calc(7%-1rem)] sm:before:w-[calc(20%-1rem)] sm:after:w-[calc(20%-1rem)] lg:pt-0 lg:before:hidden lg:after:hidden lg:grid lg:snap-none lg:grid-cols-[1fr_1.12fr_1fr] lg:items-end lg:gap-7 lg:overflow-visible";

export function podiumItemClass(i: number) {
  return cn(
    "w-[86%] shrink-0 snap-center sm:w-[60%] lg:w-auto",
    PODIUM_ORDER[i],
    i === 0 ? "lg:-translate-y-6" : "",
  );
}

export type PodiumSlider = ReturnType<typeof usePodiumSlider>;
