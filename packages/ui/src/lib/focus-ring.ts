/** Ring utilities for controls that set their own offset background. */
export const FOCUS_VISIBLE_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

/**
 * The keyboard focus ring every interactive element shows (DESIGN.md, Focus
 * rings visible; SPATIAL.md §4.2): the `--ring` colour, 2 px wide, 2 px from
 * the element, drawn on keyboard focus and not on a click. The offset gap
 * takes the page background, so it does not show as a white halo in dark mode.
 *
 * The ring draws 4 px outside the element, so an ancestor that clips its
 * overflow needs at least 4 px of room around the element.
 */
export const FOCUS_RING = `ring-offset-background ${FOCUS_VISIBLE_RING}`;

/** Keep the indicator visible when a scrolling container clips its bounds. */
export const FOCUS_RING_INSET = `focus-visible:ring-inset ${FOCUS_RING}`;
