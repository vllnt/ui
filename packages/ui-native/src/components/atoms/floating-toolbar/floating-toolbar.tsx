import type { ReactNode, Ref } from "react";
import { StyleSheet, Text, type View, type ViewProps } from "react-native";

import { GlassSurface } from "../../../primitives/glass-surface";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import type { MaterialProps } from "../../../primitives/material";
import { useTheme } from "../../../theme/theme-provider";

/** One caller-identified native toolbar action. */
export type FloatingToolbarAction = {
  readonly disabled?: boolean;
  readonly icon?: ReactNode;
  readonly id: string;
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: "destructive" | "primary" | "secondary";
};

/** Localized labels for a floating toolbar. */
export type FloatingToolbarLabels = {
  readonly region: string;
};

/** Props for a toolbar positioned in its nearest native layout container. */
export type FloatingToolbarProps = MaterialProps &
  Omit<ViewProps, "children" | "ref"> & {
    readonly actions: readonly FloatingToolbarAction[];
    readonly labels: FloatingToolbarLabels;
    readonly ref?: Ref<View>;
    readonly x: number;
    readonly y: number;
  };

const styles = StyleSheet.create({
  action: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  root: {
    alignItems: "center",
    flexDirection: "row",
    position: "absolute",
  },
});

function actionColors(
  theme: ReturnType<typeof useTheme>,
  variant: NonNullable<FloatingToolbarAction["variant"]>,
) {
  if (variant === "primary") {
    return {
      backgroundColor: theme.colors.primary,
      color: theme.colors.primaryForeground,
    };
  }
  if (variant === "destructive") {
    return {
      backgroundColor: theme.colors.destructive,
      color: theme.colors.destructiveForeground,
    };
  }
  return {
    backgroundColor: theme.colors.secondary,
    color: theme.colors.secondaryForeground,
  };
}

/**
 * Compact RN-core action bar with explicit host-owned coordinates. VoiceOver
 * ignores labels on non-focusable containers, so `labels.region` is each
 * action's hint.
 */
function FloatingToolbar({
  actions,
  labels,
  material,
  ref,
  style,
  x,
  y,
  ...props
}: FloatingToolbarProps) {
  const theme = useTheme();
  return (
    <GlassSurface
      {...props}
      accessibilityRole="toolbar"
      elevated
      material={material}
      ref={ref}
      style={[
        styles.root,
        {
          borderRadius: theme.radius.md,
          gap: theme.spacing[1],
          left: x,
          padding: theme.spacing[1],
          top: y,
        },
        style,
      ]}
      variant="dense"
    >
      {actions.map((action) => {
        const colors = actionColors(theme, action.variant ?? "secondary");
        const handlePress = () => {
          action.onPress();
        };
        return (
          <InteractivePressable
            accessibilityHint={labels.region}
            accessibilityLabel={action.label}
            accessibilityRole="button"
            accessibilityState={{ disabled: action.disabled }}
            disabled={action.disabled}
            filled
            key={action.id}
            onPress={handlePress}
            style={[
              styles.action,
              {
                backgroundColor: colors.backgroundColor,
                borderRadius: theme.radius.md,
                gap: theme.spacing[2],
                paddingHorizontal: theme.spacing[3],
              },
            ]}
          >
            {action.icon}
            <Text
              style={[
                theme.typography.scale.bodySmall,
                {
                  color: colors.color,
                  fontWeight: theme.typography.fontWeight.label,
                },
              ]}
            >
              {action.label}
            </Text>
          </InteractivePressable>
        );
      })}
    </GlassSurface>
  );
}
FloatingToolbar.displayName = "FloatingToolbar";

export { FloatingToolbar };
