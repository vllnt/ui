/**
 * Classes that grow a control's pointer target to the input mode's least size
 * without moving anything: a transparent `::after` box, centred on the
 * control, is never smaller than `--target-min` and never smaller than the
 * control. The theme sets `--target-min` from `data-input` on the root: 24 px
 * for a pointer, 44 px for touch (also a coarse pointer with no attribute) and
 * 60 px for spatial. Without the theme the box is 24 px (WCAG 2.5.8). Put the
 * classes on a control that does not clip its overflow. A control that is
 * already positioned keeps its own position.
 *
 * @example
 * <button className={cn(HIT_AREA, "size-4")} />
 */
export const HIT_AREA =
  "relative after:absolute after:left-1/2 after:top-1/2 after:size-full after:min-h-[var(--target-min,1.5rem)] after:min-w-[var(--target-min,1.5rem)] after:-translate-x-1/2 after:-translate-y-1/2";

/**
 * The same box for a wrapper whose `[role=radio]` child is the clickable
 * control, laid over the wrapper. The box has to belong to that child: a box on
 * the wrapper would sit above the child and take its clicks and hovers.
 */
export const HIT_AREA_RADIO_CHILD =
  "[&>[role=radio]]:after:absolute [&>[role=radio]]:after:left-1/2 [&>[role=radio]]:after:top-1/2 [&>[role=radio]]:after:size-full [&>[role=radio]]:after:min-h-[var(--target-min,1.5rem)] [&>[role=radio]]:after:min-w-[var(--target-min,1.5rem)] [&>[role=radio]]:after:-translate-x-1/2 [&>[role=radio]]:after:-translate-y-1/2";

/**
 * @deprecated Use {@link HIT_AREA}, the same box: at least 24 px, growing
 * with the input mode.
 */
export const HIT_AREA_24 = HIT_AREA;

/**
 * @deprecated Use {@link HIT_AREA_RADIO_CHILD}, the same box: at least 24 px,
 * growing with the input mode.
 */
export const HIT_AREA_24_RADIO_CHILD = HIT_AREA_RADIO_CHILD;
