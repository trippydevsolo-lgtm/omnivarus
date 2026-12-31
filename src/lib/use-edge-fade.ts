import { useEffect, useState, type RefObject } from "react";

/**
 * Fade the edge a sideways-scrolling strip is cut off at, so a half-visible label reads as
 * "scroll for more". Returns the mask class to put on the scrolling element.
 */
export function useScrollEdges(
  strip: RefObject<HTMLElement | null>,
  dep: unknown,
): { start: boolean; end: boolean } {
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const ul = strip.current;
    if (!ul) return;
    // In right-to-left pages scrollLeft runs from 0 down to negative numbers, so read its size.
    const read = () => {
      const from = Math.abs(ul.scrollLeft);
      setEdges({ start: from > 4, end: from + ul.clientWidth < ul.scrollWidth - 4 });
    };
    read();
    ul.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      ul.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, [strip, dep]);
  return edges;
}

/** The mask class for a strip with these cut-off edges. */
export const fadeClass = (edges: { start: boolean; end: boolean }): string =>
  edges.start && edges.end
    ? "[mask-image:linear-gradient(to_right,transparent,black_28px,black_calc(100%-28px),transparent)]"
    : edges.start
      ? "[mask-image:linear-gradient(to_right,transparent,black_28px)] rtl:[mask-image:linear-gradient(to_left,transparent,black_28px)]"
      : edges.end
        ? "[mask-image:linear-gradient(to_left,transparent,black_28px)] rtl:[mask-image:linear-gradient(to_right,transparent,black_28px)]"
        : "";

export function useEdgeFade(strip: RefObject<HTMLElement | null>, dep: unknown): string {
  return fadeClass(useScrollEdges(strip, dep));
}
