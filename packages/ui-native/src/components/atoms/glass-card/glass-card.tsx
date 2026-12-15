import {
  GlassSurface,
  type GlassSurfaceProps,
} from "../../../primitives/glass-surface";
import { useTheme } from "../../../theme/theme-provider";

/**
 * Props for the native GlassCard. `material="solid"` opts out of glass. The
 * card is always dense and never floating, as on web, so `variant` and
 * `elevated` are not props.
 */
export type GlassCardProps = Omit<GlassSurfaceProps, "elevated" | "variant">;

/**
 * Frosted card for content that follows a title and a body, a dense
 * GlassSurface with the web card's 24 pt padding. It draws Liquid Glass or a
 * backdrop blur under the dense tint, and the opaque solid tokens when
 * `material="solid"`, under Reduce Transparency or a high-contrast setting, or
 * when the app installs neither optional peer. Text inside it takes the
 * surface's foreground color.
 *
 * It adds no accessibility role, focus target or press handler. Set
 * `accessible` and an `accessibilityLabel` on a card that acts as a landmark.
 */
function GlassCard({ style, ...props }: GlassCardProps) {
  const theme = useTheme();
  return (
    <GlassSurface
      {...props}
      style={[{ padding: theme.spacing[6] }, style]}
      variant="dense"
    />
  );
}
GlassCard.displayName = "GlassCard";

export { GlassCard };
