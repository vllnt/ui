import {
  GlassSurface,
  type GlassSurfaceProps,
} from "../../../primitives/glass-surface";

/**
 * Props for the native GlassPanel. `material="solid"` opts out of glass. The
 * panel is always dense and never floating, as on web, so `variant` and
 * `elevated` are not props.
 */
export type GlassPanelProps = Omit<GlassSurfaceProps, "elevated" | "variant">;

/**
 * Frosted panel for body text, muted text and controls. It draws the dense
 * glass tint over Liquid Glass or a backdrop blur, and the opaque solid tokens
 * when `material="solid"`, under Reduce Transparency or a high-contrast
 * setting, or when the app installs neither optional peer.
 *
 * It adds no accessibility role, focus target or press handler. Set
 * `accessible` and an `accessibilityLabel` on a panel that acts as a landmark.
 */
function GlassPanel(props: GlassPanelProps) {
  return <GlassSurface {...props} variant="dense" />;
}
GlassPanel.displayName = "GlassPanel";

export { GlassPanel };
