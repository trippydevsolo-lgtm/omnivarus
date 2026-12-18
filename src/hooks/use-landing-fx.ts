// Landing page reveal-on-scroll and the cursor spotlight on .fx-spot cards (see styles.css).
import { useEffect } from "react";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Reveals: every [data-reveal] section below the fold starts hidden (data-shown="false")
 * and plays its entrance once when it scrolls in. Sections already on screen get
 * data-shown="static" and never replay. Also wires the cursor spotlight on .fx-spot cards.
 */
export function useLandingFx() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (reduced() || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.setAttribute("data-shown", "static"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).setAttribute("data-shown", "true");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    for (const el of els) {
      const r = el.getBoundingClientRect();
      const onScreen = r.top < window.innerHeight && r.bottom > 0;
      el.setAttribute("data-shown", onScreen ? "static" : "false");
      if (!onScreen) io.observe(el);
    }

    let offMove = () => {};
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const onMove = (ev: PointerEvent) => {
        const card = (ev.target as Element | null)?.closest?.(".fx-spot") as HTMLElement | null;
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
        card.style.setProperty("--my", `${ev.clientY - r.top}px`);
      };
      document.addEventListener("pointermove", onMove, { passive: true });
      offMove = () => document.removeEventListener("pointermove", onMove);
    }
    return () => {
      io.disconnect();
      offMove();
    };
  }, []);
}
