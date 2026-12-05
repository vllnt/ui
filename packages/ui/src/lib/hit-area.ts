/**
 * Classes that grow a small control's pointer target to at least 24 x 24 CSS
 * pixels (WCAG 2.5.8) without moving anything: a transparent `::after` box,
 * centred on the control, is never smaller than 24 px and never smaller than
 * the control. Put them on a control that is under 24 px and does not clip its
 * overflow. A control that is already positioned keeps its own position.
 */
export const HIT_AREA_24 =
  "relative after:absolute after:left-1/2 after:top-1/2 after:size-full after:min-h-6 after:min-w-6 after:-translate-x-1/2 after:-translate-y-1/2";

/**
 * The same box for a wrapper whose `[role=radio]` child is the clickable
 * control, laid over the wrapper. The box has to belong to that child: a box on
 * the wrapper would sit above the child and take its clicks and hovers.
 */
export const HIT_AREA_24_RADIO_CHILD =
  "[&>[role=radio]]:after:absolute [&>[role=radio]]:after:left-1/2 [&>[role=radio]]:after:top-1/2 [&>[role=radio]]:after:size-full [&>[role=radio]]:after:min-h-6 [&>[role=radio]]:after:min-w-6 [&>[role=radio]]:after:-translate-x-1/2 [&>[role=radio]]:after:-translate-y-1/2";

/**
 * The same box, sized by the input mode: never smaller than `--target-min`,
 * which the theme sets from `data-input` on the root (24 px for a pointer,
 * 44 px for touch, also a coarse pointer with no known attribute, and 60 px
 * for spatial), and 24 px without the theme. Use it on a control with room
 * around it; controls packed closer than a touch target sit inside
 * {@link HIT_AREA_DENSE} or use {@link HIT_AREA_24}, so a grown box never
 * takes presses from a neighbour.
 *
 * @example
 * <button className={cn(HIT_AREA, "size-9")} />
 */
export const HIT_AREA =
  "relative after:absolute after:left-1/2 after:top-1/2 after:size-full after:min-h-[var(--target-min,1.5rem)] after:min-w-[var(--target-min,1.5rem)] after:-translate-x-1/2 after:-translate-y-1/2";

/**
 * Keeps every {@link HIT_AREA} inside an element at the pointer size (24 px)
 * in every input mode, for controls packed closer than a touch target: a
 * month of days, a toggle group, a toolbar, a button group. It sets
 * `--target-min` on the element; nothing visible changes.
 *
 * @example
 * <div className={cn(HIT_AREA_DENSE, "flex gap-1")}>{iconButtons}</div>
 */
export const HIT_AREA_DENSE =
  "[--target-min:var(--size-target-pointer,1.5rem)]";

/**
 * A transparent `::after` over the control's own box, for controls already at
 * least `--target-min` in both directions (they grow their visible box with
 * the input mode): it covers rounded corners, so a press anywhere in the
 * bounding box lands on the control. Layout places it, not a transform, so
 * it snaps to whole pixels like the box and never takes a neighbour's edge,
 * as {@link HIT_AREA} could between controls that sit edge to edge.
 *
 * @example
 * <button className={cn(HIT_AREA_SELF, "min-h-[var(--target-min)] rounded-md")} />
 */
export const HIT_AREA_SELF = "relative after:absolute after:inset-0";
