import { isValidElement, type ReactNode, type Ref, useState } from "react";

import type { NativeTheme } from "@vllnt/ui-core";
import {
  type PressableProps,
  StyleSheet,
  Text as NativeText,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";

import {
  decorativeProps,
  useAnnounceOnChange,
} from "../../../primitives/accessibility";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import { TextColorContext } from "../../../primitives/text-color";
import { useTheme } from "../../../theme/theme-provider";
import { Text } from "../../atoms/text/text";

/**
 * Semantic native banner variants. `neutral` is for a state with no tone, such
 * as "unknown"; it looks and behaves like `info`.
 */
export type BannerVariant =
  | "destructive"
  | "info"
  | "neutral"
  | "success"
  | "warning";
/** The shape of a banner: a full-width `bar`, or a rounded `card` with a border on every side. */
export type BannerLayout = "bar" | "card";
/**
 * Props for a persistent native announcement. Urgent variants announce
 * `accessibilityLabel`, or by default the text found in their children.
 */
export type BannerProps = Omit<ViewProps, "children"> & {
  readonly children?: ReactNode;
  readonly dismissible?: boolean;
  readonly dismissLabel?: string;
  /** A decorative mark, for example `<Icon icon={statusIcons.warning} />`. */
  readonly icon?: ReactNode;
  /** `bar` (default) rules the bottom edge; `card` borders every side and rounds the corners. */
  readonly layout?: BannerLayout;
  readonly onDismiss?: () => void;
  readonly ref?: Ref<View>;
  readonly variant?: BannerVariant;
};
/** Props for an action rendered inside a banner. */
export type BannerActionProps = PressableProps & { readonly ref?: Ref<View> };

const styles = StyleSheet.create({
  action: {
    alignItems: "center",
    borderWidth: 1,
    justifyContent: "center",
  },
  bar: {
    borderBottomWidth: 1,
  },
  body: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  card: {
    borderWidth: 1,
  },
  dismiss: {
    alignItems: "center",
    justifyContent: "center",
  },
  root: {
    alignItems: "flex-start",
    flexDirection: "row",
    width: "100%",
  },
});

function textContent(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node))
    return node
      .map((child: ReactNode) => textContent(child))
      .filter((text) => text.length > 0)
      .join(", ");
  if (isValidElement<{ readonly children?: ReactNode }>(node))
    return textContent(node.props.children);
  return "";
}

function BannerBody({
  children,
  gap,
  surfaceColor,
}: {
  readonly children?: ReactNode;
  readonly gap: number;
  readonly surfaceColor?: string;
}) {
  return (
    <TextColorContext value={surfaceColor}>
      <View style={[styles.body, { gap }]}>
        {typeof children === "string" || typeof children === "number" ? (
          <Text>{children}</Text>
        ) : (
          children
        )}
      </View>
    </TextColorContext>
  );
}
BannerBody.displayName = "BannerBody";

function BannerDismiss({
  color,
  label,
  onPress,
}: {
  readonly color: string;
  readonly label: string;
  readonly onPress: () => void;
}) {
  return (
    <InteractivePressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.dismiss}
    >
      <NativeText style={{ color }}>×</NativeText>
    </InteractivePressable>
  );
}
BannerDismiss.displayName = "BannerDismiss";

function liveRegionFor(variant: BannerVariant) {
  if (variant === "destructive") return "assertive";
  return variant === "warning" ? "polite" : undefined;
}

/** The fill, rule color, corner radius and spacing of a banner in `theme`. */
function bannerSurface(
  theme: NativeTheme,
  variant: BannerVariant,
  layout: BannerLayout,
): ViewStyle {
  const filled = variant === "destructive";
  return {
    backgroundColor: filled ? theme.colors.destructive : theme.colors.muted,
    borderColor: filled ? theme.colors.destructive : theme.colors.border,
    borderRadius: layout === "card" ? theme.radius.lg : undefined,
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
  };
}

/**
 * Native announcement bar or card with optional local dismissal. Screen readers
 * speak destructive and warning banners when they appear (TalkBack through a
 * live region, iOS through an announcement); the other variants, `neutral`
 * included, are silent. The icon slot is decorative, and package `Text` and
 * `Icon` inside a destructive banner use the destructive foreground.
 */
function Banner({
  accessibilityLabel,
  children,
  dismissible = false,
  dismissLabel = "Dismiss",
  icon,
  layout = "bar",
  onDismiss,
  ref,
  style,
  variant = "info",
  ...props
}: BannerProps) {
  const theme = useTheme();
  const [dismissed, setDismissed] = useState(false);
  const liveRegion = props.accessibilityLiveRegion ?? liveRegionFor(variant);
  const announces = liveRegion !== undefined && liveRegion !== "none";
  const destructive = variant === "destructive";
  const foreground = destructive
    ? theme.colors.destructiveForeground
    : theme.colors.foreground;
  // Package `Text` and `Icon` default to the page foreground, which is
  // unreadable on the filled destructive surface, so it provides its own.
  const surfaceColor = destructive ? foreground : undefined;
  useAnnounceOnChange(
    announces && !dismissed
      ? (accessibilityLabel ?? textContent(children))
      : undefined,
    { initial: true, liveRegion: true },
  );
  if (dismissed) return null;

  return (
    <View
      {...props}
      accessibilityLabel={accessibilityLabel}
      accessibilityLiveRegion={liveRegion}
      ref={ref}
      style={[
        styles.root,
        layout === "card" ? styles.card : styles.bar,
        bannerSurface(theme, variant, layout),
        style,
      ]}
    >
      {icon ? (
        <TextColorContext value={surfaceColor}>
          <View {...decorativeProps}>{icon}</View>
        </TextColorContext>
      ) : null}
      <BannerBody gap={theme.spacing[3]} surfaceColor={surfaceColor}>
        {children}
      </BannerBody>
      {dismissible ? (
        <BannerDismiss
          color={foreground}
          label={dismissLabel}
          onPress={() => {
            setDismissed(true);
            onDismiss?.();
          }}
        />
      ) : null}
    </View>
  );
}
Banner.displayName = "Banner";

/** Compact native action for a banner body. */
function BannerAction({
  children,
  disabled = false,
  ref,
  style,
  ...props
}: BannerActionProps) {
  const theme = useTheme();
  const isDisabled = disabled === true;
  return (
    <InteractivePressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ ...props.accessibilityState, disabled: isDisabled }}
      disabled={isDisabled}
      ref={ref}
      style={(state) => [
        styles.action,
        {
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          paddingHorizontal: theme.spacing[3],
        },
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {typeof children === "function" ? children : children}
    </InteractivePressable>
  );
}
BannerAction.displayName = "BannerAction";

export { Banner, BannerAction };
