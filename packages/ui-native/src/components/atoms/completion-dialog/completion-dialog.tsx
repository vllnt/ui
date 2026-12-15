"use client";

import type { ReactNode, Ref } from "react";
import { StyleSheet, Text, View, type ViewProps } from "react-native";

import { GlassSurface } from "../../../primitives/glass-surface";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import type { MaterialProps } from "../../../primitives/material";
import {
  ModalLayer,
  type ModalLayerCloseReason,
  type ModalLayerPresentationProps,
} from "../../../primitives/modal-layer";
import { SurfaceText } from "../../../primitives/surface-text";
import { typeStyle } from "../../../primitives/type-style";
import {
  controllableOptions,
  useControllableState,
} from "../../../primitives/use-controllable-state";
import { useReducedMotion } from "../../../primitives/use-reduced-motion";
import { useTheme } from "../../../theme/theme-provider";

/** Props for a safe native completion decision dialog. */
export type CompletionDialogProps = MaterialProps &
  ModalLayerPresentationProps & {
    readonly cancelLabel: string;
    readonly closeLabel: string;
    readonly confirmLabel: string;
    readonly defaultOpen?: boolean;
    readonly description?: ReactNode;
    readonly onCancel: () => void;
    readonly onConfirm: () => void;
    readonly onOpenChange?: (open: boolean) => void;
    readonly onRequestClose?: (reason: ModalLayerCloseReason) => void;
    readonly open?: boolean;
    readonly ref?: Ref<View>;
    readonly safeArea?: (content: ReactNode) => ReactNode;
    readonly surfaceProps?: Omit<ViewProps, "children" | "ref">;
    readonly title: string;
  };

const styles = StyleSheet.create({
  action: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  actions: { flexDirection: "row" },
  backdrop: { flex: 1, justifyContent: "center" },
  close: {
    alignItems: "center",
    justifyContent: "center",
    position: "absolute",
    right: 8,
    top: 8,
  },
  closeGlyph: { fontSize: 20 },
  surface: { alignSelf: "center", maxWidth: 480, width: "92%" },
});

/**
 * Native modal handling Android back and accessibility escape through
 * ModalLayer. Screen readers meet the title header first; the pinned close
 * button follows it in reading order.
 */
function CompletionDialog({
  cancelLabel,
  closeLabel,
  confirmLabel,
  defaultOpen = false,
  description,
  material,
  onCancel,
  onConfirm,
  onOpenChange,
  onRequestClose,
  open,
  ref,
  safeArea,
  surfaceProps,
  title,
  ...presentationProps
}: CompletionDialogProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useControllableState(
    controllableOptions(open, defaultOpen, onOpenChange),
  );
  const close = (reason: ModalLayerCloseReason) => {
    onRequestClose?.(reason);
    setVisible(false);
  };

  return (
    <ModalLayer
      {...presentationProps}
      animationType={
        reduceMotion ? "none" : (presentationProps.animationType ?? "fade")
      }
      contentProps={{
        style: [styles.backdrop, { backgroundColor: theme.colors.muted }],
      }}
      keyboardAvoidingViewProps={{ style: styles.backdrop }}
      onClose={close}
      ref={ref}
      safeArea={safeArea}
      visible={visible}
    >
      <GlassSurface
        {...surfaceProps}
        elevated
        material={material}
        style={[
          styles.surface,
          {
            borderRadius: theme.radius.md,
            gap: theme.spacing[4],
            padding: theme.spacing[6],
            paddingTop: theme.spacing[8],
          },
          surfaceProps?.style,
        ]}
        variant="dense"
      >
        <SurfaceText
          accessibilityRole="header"
          scale="bodyLarge"
          weight="heading"
        >
          {title}
        </SurfaceText>
        <InteractivePressable
          accessibilityLabel={closeLabel}
          accessibilityRole="button"
          onPress={() => {
            close("requestClose");
          }}
          style={styles.close}
        >
          <SurfaceText style={styles.closeGlyph} tone="muted">
            ×
          </SurfaceText>
        </InteractivePressable>
        {typeof description === "string" || typeof description === "number" ? (
          <SurfaceText scale="bodySmall">{description}</SurfaceText>
        ) : description ? (
          <View style={{ gap: theme.spacing[2] }}>{description}</View>
        ) : null}
        <View style={[styles.actions, { gap: theme.spacing[2] }]}>
          <InteractivePressable
            accessibilityRole="button"
            filled
            onPress={() => {
              onCancel();
              setVisible(false);
            }}
            style={[
              styles.action,
              {
                backgroundColor: theme.colors.secondary,
                borderRadius: theme.radius.md,
                paddingHorizontal: theme.spacing[3],
              },
            ]}
          >
            <Text style={typeStyle(theme, "bodySmall", "secondaryForeground")}>
              {cancelLabel}
            </Text>
          </InteractivePressable>
          <InteractivePressable
            accessibilityRole="button"
            filled
            onPress={() => {
              onConfirm();
              setVisible(false);
            }}
            style={[
              styles.action,
              {
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radius.md,
                paddingHorizontal: theme.spacing[3],
              },
            ]}
          >
            <Text style={typeStyle(theme, "bodySmall", "primaryForeground")}>
              {confirmLabel}
            </Text>
          </InteractivePressable>
        </View>
      </GlassSurface>
    </ModalLayer>
  );
}
CompletionDialog.displayName = "CompletionDialog";

export { CompletionDialog };
