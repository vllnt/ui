"use client";

import type { ReactNode, Ref } from "react";
import {
  FlatList,
  type ListRenderItemInfo,
  StyleSheet,
  Text,
  View,
  type ViewProps,
} from "react-native";

import { decorativeProps } from "../../../primitives/accessibility";
import { GlassSurface } from "../../../primitives/glass-surface";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import type { MaterialProps } from "../../../primitives/material";
import {
  ModalLayer,
  type ModalLayerCloseReason,
  type ModalLayerPresentationProps,
} from "../../../primitives/modal-layer";
import { screenReaderListProps } from "../../../primitives/screen-reader-list";
import { SurfaceText } from "../../../primitives/surface-text";
import { typeStyle } from "../../../primitives/type-style";
import {
  controllableOptions,
  useControllableState,
} from "../../../primitives/use-controllable-state";
import { useReducedMotion } from "../../../primitives/use-reduced-motion";
import { useTheme } from "../../../theme/theme-provider";

/** Hardware-keyboard guidance supplied by the host application. */
export type KeyboardShortcut = {
  readonly description: string;
  readonly id: string;
  readonly keys: readonly string[];
};

/** Caller-localized native shortcut help labels. */
export type KeyboardShortcutsHelpLabels = {
  readonly close: string;
  readonly hardwareKeyboardGuidance: string;
  readonly title: string;
};

/** Props for native hardware-keyboard guidance. */
export type KeyboardShortcutsHelpProps = MaterialProps &
  ModalLayerPresentationProps & {
    readonly defaultOpen?: boolean;
    readonly footer?: ReactNode;
    readonly labels: KeyboardShortcutsHelpLabels;
    readonly onOpenChange?: (open: boolean) => void;
    readonly onRequestClose?: (reason: ModalLayerCloseReason) => void;
    readonly open?: boolean;
    readonly ref?: Ref<View>;
    readonly safeArea?: (content: ReactNode) => ReactNode;
    readonly shortcuts: readonly KeyboardShortcut[];
    readonly surfaceProps?: Omit<ViewProps, "children" | "ref">;
  };

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center" },
  close: {
    alignItems: "center",
    justifyContent: "center",
  },
  closeGlyph: { fontSize: 20 },
  description: { flex: 1 },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  key: {
    alignItems: "center",
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 32,
    minWidth: 32,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
  },
  surface: {
    alignSelf: "center",
    maxHeight: "80%",
    maxWidth: 480,
    width: "92%",
  },
});

function ShortcutRow({ shortcut }: { readonly shortcut: KeyboardShortcut }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={`${shortcut.description}: ${shortcut.keys.join(" + ")}`}
      accessible
      style={[styles.row, { gap: theme.spacing[3] }]}
    >
      <SurfaceText scale="bodySmall" style={styles.description} tone="muted">
        {shortcut.description}
      </SurfaceText>
      <View
        {...decorativeProps}
        style={{ flexDirection: "row", gap: theme.spacing[1] }}
      >
        {shortcut.keys.map((key, index) => (
          <View
            key={`${shortcut.id}-${index}`}
            style={[
              styles.key,
              {
                backgroundColor: theme.colors.muted,
                borderColor: theme.colors.border,
                borderRadius: theme.radius.sm,
                paddingHorizontal: theme.spacing[2],
              },
            ]}
          >
            <Text style={typeStyle(theme, "caption", "foreground")}>{key}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
ShortcutRow.displayName = "ShortcutRow";

function renderShortcut({ item }: ListRenderItemInfo<KeyboardShortcut>) {
  return <ShortcutRow shortcut={item} />;
}

/**
 * Displays host-provided guidance for connected hardware keyboards. It does not
 * register browser shortcuts or claim that every native device has a keyboard.
 */
function KeyboardShortcutsHelp({
  defaultOpen = false,
  footer,
  labels,
  material,
  onOpenChange,
  onRequestClose,
  open,
  ref,
  safeArea,
  shortcuts,
  surfaceProps,
  ...presentationProps
}: KeyboardShortcutsHelpProps) {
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
          },
          surfaceProps?.style,
        ]}
        variant="dense"
      >
        <View style={styles.header}>
          <SurfaceText
            accessibilityRole="header"
            scale="bodyLarge"
            weight="heading"
          >
            {labels.title}
          </SurfaceText>
          <InteractivePressable
            accessibilityLabel={labels.close}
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
        </View>
        <SurfaceText scale="bodySmall" tone="muted">
          {labels.hardwareKeyboardGuidance}
        </SurfaceText>
        <FlatList
          {...screenReaderListProps(shortcuts.length)}
          contentContainerStyle={{ gap: theme.spacing[2] }}
          data={shortcuts}
          keyExtractor={(shortcut) => shortcut.id}
          renderItem={renderShortcut}
        />
        {footer ? <View style={{ alignItems: "center" }}>{footer}</View> : null}
      </GlassSurface>
    </ModalLayer>
  );
}
KeyboardShortcutsHelp.displayName = "KeyboardShortcutsHelp";

export { KeyboardShortcutsHelp };
