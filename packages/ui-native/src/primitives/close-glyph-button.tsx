import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";

import { InteractivePressable } from "./interactive-pressable";
import { SurfaceText } from "./surface-text";

/** Props for {@link CloseGlyphButton}. */
export type CloseGlyphButtonProps = {
  /** Accessible name of the button. */
  readonly label: string;
  readonly onPress: () => void;
  /** Extra style, for example to pin the button to a corner. */
  readonly style?: StyleProp<ViewStyle>;
};

const styles = StyleSheet.create({
  close: {
    alignItems: "center",
    justifyContent: "center",
  },
  glyph: { fontSize: 20 },
});

/**
 * The × button that closes a panel drawn on glass. The glyph takes the muted
 * color of the nearest `GlassSurface`, and `label` names the button.
 */
function CloseGlyphButton({ label, onPress, style }: CloseGlyphButtonProps) {
  return (
    <InteractivePressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.close, style]}
    >
      <SurfaceText style={styles.glyph} tone="muted">
        ×
      </SurfaceText>
    </InteractivePressable>
  );
}
CloseGlyphButton.displayName = "CloseGlyphButton";

export { CloseGlyphButton };
