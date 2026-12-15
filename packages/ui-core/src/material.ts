import type { componentContracts } from "./generated/design-tokens";

/**
 * Surface material of a glass-capable component: the values of the `material`
 * prop in the `glass-card` and `glass-panel` contracts.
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
export type Material =
  (typeof componentContracts.components)["glass-card"]["props"]["material"]["values"][number];
