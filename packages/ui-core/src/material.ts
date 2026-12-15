/**
 * Surface material of a glass-capable component. The `material` prop in the
 * `glass-card` and `glass-panel` contracts lists the same two values, and
 * `material.test-d.ts` fails when they drift apart.
 *
 * - `"glass"` (default): a translucent surface with a backdrop blur, a hairline
 *   border and a top highlight.
 * - `"solid"`: an opaque surface with no blur. It makes everything inside it
 *   solid.
 *
 * A renderer also draws a glass surface as solid when the user asks for reduced
 * transparency or more contrast, when the page or the app turns glass off, and
 * where the platform cannot blur. Each renderer documents how it does so.
 */
export type Material = "glass" | "solid";
