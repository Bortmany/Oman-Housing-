// The phone header's sideways-scrolling link row: which edges still hide links,
// and which way a tap on the arrow should scroll. Pure, so it is unit-tested
// (navScroll.test.ts) in both reading directions.
//
// Browsers report `scrollLeft` as 0 at the START of the row in both directions:
// it grows positive scrolling right in English, and goes negative scrolling
// left in Arabic (right-to-left). So "how far from the start" is |scrollLeft|.

/** A couple of pixels of slack so sub-pixel rounding never shows a stray arrow. */
const SLACK_PX = 2;

export function hiddenEdges(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number,
): { start: boolean; end: boolean } {
  const max = Math.max(0, scrollWidth - clientWidth);
  const fromStart = Math.min(max, Math.abs(scrollLeft));
  return { start: fromStart > SLACK_PX, end: max - fromStart > SLACK_PX };
}

/**
 * The `left` amount for `scrollBy` that moves the row most of a screen toward
 * its end (or back toward its start). In Arabic the end of the row is on the
 * left, so the sign flips.
 */
export function scrollStep(towardEnd: boolean, rtl: boolean, clientWidth: number): number {
  const distance = Math.round(clientWidth * 0.7);
  const sign = (towardEnd ? 1 : -1) * (rtl ? -1 : 1);
  return sign * distance;
}
