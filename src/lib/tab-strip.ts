/** Room the edge arrows take, so a tab snapped to the start isn't hidden under the ‹. */
export const STRIP_PAD = 28;

/**
 * Scroll a sideways tab strip so the open tab shows whole, with the tab before it whole too where
 * both fit. Centring the open tab cut its neighbours in half ("‹ :ALLED"), which read as a typo.
 */
export function revealTab(ul: HTMLElement, on: HTMLElement) {
  ul.style.paddingInlineEnd = "";
  const prev = on.parentElement?.previousElementSibling as HTMLElement | null;
  const max = ul.scrollWidth - ul.clientWidth;
  if (max <= 0) return;
  const fits = (start: number) =>
    on.offsetLeft + on.offsetWidth - start <= ul.clientWidth - STRIP_PAD;
  const want =
    prev && fits(prev.offsetLeft - STRIP_PAD)
      ? prev.offsetLeft - STRIP_PAD
      : on.offsetLeft - STRIP_PAD;
  let left = Math.max(0, want);
  // Near the end the strip can't scroll far enough to start on a whole tab, so the first one
  // showed half cut ("‹ DS"). A little room after the last tab lets it; but a blank over a third
  // of the strip hides more than a half-cut tab would, so then it just goes to the end.
  if (left - max > ul.clientWidth / 3) left = max;
  else if (left > max) ul.style.paddingInlineEnd = `${Math.ceil(left - max)}px`;
  ul.scrollLeft = left;
}

/** Classes for a sideways tab strip: scrolling stops on whole tabs, clear of the edge arrows. */
export const STRIP_SNAP = "snap-x snap-proximity scroll-px-7";
