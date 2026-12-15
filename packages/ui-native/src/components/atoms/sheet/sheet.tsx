"use client";

import type { ReactNode, Ref } from "react";
import { StyleSheet, Text as NativeText, type View } from "react-native";

import { useFocusWhenShown } from "../../../primitives/accessibility";
import { GlassSurface } from "../../../primitives/glass-surface";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import type { MaterialProps } from "../../../primitives/material";
import {
  ModalLayer,
  type ModalLayerCloseReason,
} from "../../../primitives/modal-layer";
import { SurfaceText } from "../../../primitives/surface-text";
import {
  controllableOptions,
  useControllableState,
} from "../../../primitives/use-controllable-state";
import { useReducedMotion } from "../../../primitives/use-reduced-motion";
import { useTheme } from "../../../theme/theme-provider";

/** Native sheet edge. */
export type SheetSide = "bottom" | "left" | "right" | "top";
/**
 * Props for an edge-anchored native modal sheet. The panel draws on glass by
 * default; `material="solid"` opts out.
 */
export type SheetProps = MaterialProps & {
  readonly children?: ReactNode;
  readonly closeLabel: string;
  readonly defaultOpen?: boolean;
  readonly description?: string;
  /** `false` draws the sheet in place instead of in a host Modal. */
  readonly modal?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onRequestClose?: (reason: ModalLayerCloseReason) => void;
  readonly open?: boolean;
  readonly ref?: Ref<View>;
  readonly safeArea?: (content: ReactNode) => ReactNode;
  readonly side?: SheetSide;
  readonly title: string;
};

/** The edge that faces the page, where the web sheet draws its only border. */
const openEdge = {
  bottom: "top",
  left: "right",
  right: "left",
  top: "bottom",
} as const satisfies Record<SheetSide, string>;

const styles = StyleSheet.create({
  close: {
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flex: 1 },
  horizontal: { height: "100%", width: "82%" },
  vertical: { maxHeight: "82%", width: "100%" },
});

/** Edge modal presentation without browser-positioning or focus-trap claims. */
function Sheet({
  children,
  closeLabel,
  defaultOpen = false,
  description,
  material,
  modal = true,
  onOpenChange,
  onRequestClose,
  open,
  ref,
  safeArea,
  side = "right",
  title,
}: SheetProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useControllableState(
    controllableOptions(open, defaultOpen, onOpenChange),
  );
  const titleRef = useFocusWhenShown<NativeText>(visible && !modal);
  const close = (reason: ModalLayerCloseReason) => {
    onRequestClose?.(reason);
    setVisible(false);
  };
  const horizontal = side === "left" || side === "right";

  return (
    <ModalLayer
      animationType={reduceMotion ? "none" : "slide"}
      contentProps={{
        style: [
          styles.content,
          {
            alignItems:
              side === "left"
                ? "flex-start"
                : side === "right"
                  ? "flex-end"
                  : "stretch",
            justifyContent:
              side === "top"
                ? "flex-start"
                : side === "bottom"
                  ? "flex-end"
                  : "center",
          },
        ],
      }}
      keyboardAvoidingViewProps={{ style: styles.content }}
      modal={modal}
      onClose={close}
      presentationStyle="overFullScreen"
      ref={ref}
      safeArea={safeArea}
      visible={visible}
    >
      <GlassSurface
        elevated
        hairlineEdges={[openEdge[side]]}
        material={material}
        style={[
          horizontal ? styles.horizontal : styles.vertical,
          {
            borderRadius: 0,
            gap: theme.spacing[4],
            padding: theme.spacing[6],
          },
        ]}
        variant="dense"
      >
        <SurfaceText
          accessibilityRole="header"
          ref={titleRef}
          scale="bodyLarge"
          weight="heading"
        >
          {title}
        </SurfaceText>
        {description ? (
          <SurfaceText scale="bodySmall" tone="muted">
            {description}
          </SurfaceText>
        ) : null}
        {children}
        <InteractivePressable
          accessibilityLabel={closeLabel}
          accessibilityRole="button"
          filled
          onPress={() => {
            close("requestClose");
          }}
          style={[
            styles.close,
            {
              backgroundColor: theme.colors.secondary,
              borderRadius: theme.radius.md,
            },
          ]}
        >
          <NativeText style={{ color: theme.colors.secondaryForeground }}>
            {closeLabel}
          </NativeText>
        </InteractivePressable>
      </GlassSurface>
    </ModalLayer>
  );
}
Sheet.displayName = "Sheet";

export { Sheet };
