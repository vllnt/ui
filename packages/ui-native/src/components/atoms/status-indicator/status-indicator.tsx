import type { NativeTheme } from "@vllnt/ui-core";
import type { ComponentType, ReactNode, Ref } from "react";
import {
  StyleSheet,
  Text as NativeText,
  type TextStyle,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";

import {
  decorativeProps,
  useAnnounceOnChange,
} from "../../../primitives/accessibility";
import { TextColorContext } from "../../../primitives/text-color";
import { useTheme } from "../../../theme/theme-provider";

/** Semantic status tone. */
export type StatusIndicatorTone =
  | "danger"
  | "info"
  | "neutral"
  | "success"
  | "warning";
/** Native status indicator size. */
export type StatusIndicatorSize = "lg" | "md" | "sm";
/** Native status indicator surface treatment. */
export type StatusIndicatorVariant = "outline" | "soft" | "solid";

/** Localized tone names appended to the spoken label. */
export type StatusIndicatorLabels = {
  /** Defaults to the tone value, for example "success". */
  readonly tone?: Partial<Record<StatusIndicatorTone, string>>;
};

/** What a status glyph draws from: the color and the side of its square, in points. */
export type StatusGlyphProps = {
  readonly color: string;
  readonly size: number;
};

/** Props for a native status label. */
export type StatusIndicatorProps = Omit<ViewProps, "children"> & {
  /** Speaks label changes: live region on Android, announcement on iOS. */
  readonly announceChanges?: boolean;
  /**
   * A mark drawn in place of the dot, for example `<Icon icon={...} />`. It wins
   * over `showIcon`, takes the pill's mark color through the text-color
   * context, and is decorative.
   */
  readonly icon?: ReactNode;
  readonly label: string;
  readonly labels?: StatusIndicatorLabels;
  readonly ref?: Ref<View>;
  readonly showDot?: boolean;
  /**
   * Draws the tone's glyph from {@link statusIcons} in place of the dot, so
   * the tone does not rest on color alone. Decorative: the spoken label is the
   * same with or without it.
   */
  readonly showIcon?: boolean;
  readonly size?: StatusIndicatorSize;
  readonly tone?: StatusIndicatorTone;
  readonly variant?: StatusIndicatorVariant;
};

type StatusPresentation = {
  readonly color: string;
  readonly container: ViewStyle;
  readonly dotSize: number;
  readonly glyphSize: number;
  readonly markColor: string;
  readonly minHeight: number;
  readonly paddingHorizontal: number;
  readonly text: TextStyle;
  readonly textColor: string;
};

const styles = StyleSheet.create({
  glyph: {
    alignItems: "center",
    justifyContent: "center",
  },
  mark: {
    fontWeight: "700",
    includeFontPadding: false,
    textAlign: "center",
  },
  root: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderWidth: 1,
    flexDirection: "row",
  },
});

/**
 * A circle with a mark in it, drawn from a view and one character, so
 * ui-native needs no SVG library. The mark differs per tone, so a tone does
 * not rest on color alone.
 */
function statusGlyph(
  mark: string,
  name: string,
): ComponentType<StatusGlyphProps> {
  function StatusGlyph({ color, size }: StatusGlyphProps) {
    const theme = useTheme();
    return (
      <View
        style={[
          styles.glyph,
          {
            borderColor: color,
            borderRadius: theme.radius.full,
            borderWidth: 1,
            height: size,
            width: size,
          },
        ]}
      >
        <NativeText
          allowFontScaling={false}
          style={[
            styles.mark,
            { color, fontSize: size * 0.7, lineHeight: size - 2 },
          ]}
        >
          {mark}
        </NativeText>
      </View>
    );
  }
  StatusGlyph.displayName = name;
  return StatusGlyph;
}

/**
 * The glyph of each tone, which `showIcon` draws and which a `Banner` `icon`
 * takes through `<Icon icon={statusIcons.warning} />`. Each takes a `color` and
 * a `size` and draws in them.
 */
const statusIcons = {
  danger: statusGlyph("×", "StatusIconDanger"),
  info: statusGlyph("i", "StatusIconInfo"),
  neutral: statusGlyph("?", "StatusIconNeutral"),
  success: statusGlyph("✓", "StatusIconSuccess"),
  warning: statusGlyph("!", "StatusIconWarning"),
} as const satisfies Record<
  StatusIndicatorTone,
  ComponentType<StatusGlyphProps>
>;

type StatusDimensions = Pick<
  StatusPresentation,
  "dotSize" | "glyphSize" | "minHeight" | "paddingHorizontal" | "text"
>;

function statusDimensions(
  theme: NativeTheme,
): Record<StatusIndicatorSize, StatusDimensions> {
  return {
    lg: {
      dotSize: 10,
      glyphSize: 16,
      minHeight: 32,
      paddingHorizontal: theme.spacing[3],
      text: theme.typography.scale.bodySmall,
    },
    md: {
      dotSize: 8,
      glyphSize: 14,
      minHeight: 28,
      paddingHorizontal: theme.spacing[2],
      text: theme.typography.scale.caption,
    },
    sm: {
      dotSize: 6,
      glyphSize: 12,
      minHeight: 24,
      paddingHorizontal: theme.spacing[2],
      text: theme.typography.scale.caption,
    },
  };
}

function resolveStatusPresentation(
  theme: NativeTheme,
  options: {
    readonly size: StatusIndicatorSize;
    readonly tone: StatusIndicatorTone;
    readonly variant: StatusIndicatorVariant;
  },
): StatusPresentation {
  const { size, tone, variant } = options;
  const color = {
    danger: theme.colors.destructive,
    info: theme.colors.secondaryForeground,
    neutral: theme.colors.mutedForeground,
    success: theme.colors.primary,
    warning: theme.colors.accentForeground,
  } satisfies Record<StatusIndicatorTone, string>;
  const currentColor = color[tone];
  const container = {
    backgroundColor:
      variant === "solid"
        ? currentColor
        : variant === "soft"
          ? theme.colors.muted
          : theme.colors.background,
    borderColor: variant === "outline" ? currentColor : theme.colors.border,
  };
  const textColor =
    variant === "solid"
      ? tone === "danger"
        ? theme.colors.destructiveForeground
        : theme.colors.primaryForeground
      : theme.colors.foreground;
  return {
    color: currentColor,
    container,
    // A solid pill fills with the tone, so its mark takes the label color.
    markColor: variant === "solid" ? textColor : currentColor,
    textColor,
    ...statusDimensions(theme)[size],
  };
}

/** The lead of a pill: the icon you pass, else the tone's glyph, else a dot. */
function StatusLead({
  icon,
  presentation,
  showDot,
  showIcon,
  tone,
}: {
  readonly icon?: ReactNode;
  readonly presentation: StatusPresentation;
  readonly showDot: boolean;
  readonly showIcon: boolean;
  readonly tone: StatusIndicatorTone;
}) {
  const theme = useTheme();
  const Glyph = statusIcons[tone];
  const mark =
    icon ??
    (showIcon ? (
      <Glyph color={presentation.markColor} size={presentation.glyphSize} />
    ) : undefined);
  if (mark !== undefined) {
    return (
      <TextColorContext value={presentation.markColor}>
        <View {...decorativeProps}>{mark}</View>
      </TextColorContext>
    );
  }
  return showDot ? (
    <View
      {...decorativeProps}
      style={{
        backgroundColor: presentation.color,
        borderRadius: theme.radius.full,
        height: presentation.dotSize,
        width: presentation.dotSize,
      }}
    />
  ) : null;
}
StatusLead.displayName = "StatusLead";

/**
 * Token-driven native status label that pairs color with readable text. It
 * leads with the `icon` you pass, else the tone's glyph when `showIcon` is on,
 * else a dot unless `showDot` is off.
 */
function StatusIndicator({
  accessibilityLabel,
  announceChanges = false,
  icon,
  label,
  labels,
  ref,
  showDot = true,
  showIcon = false,
  size = "md",
  style,
  tone = "neutral",
  variant = "soft",
  ...props
}: StatusIndicatorProps) {
  const theme = useTheme();
  const presentation = resolveStatusPresentation(theme, {
    size,
    tone,
    variant,
  });
  const spoken =
    accessibilityLabel ?? `${label}, ${labels?.tone?.[tone] ?? tone}`;
  useAnnounceOnChange(announceChanges ? spoken : undefined, {
    liveRegion: true,
  });

  return (
    <View
      {...props}
      accessibilityLabel={spoken}
      accessibilityLiveRegion={announceChanges ? "polite" : "none"}
      accessible
      ref={ref}
      style={[
        styles.root,
        presentation.container,
        {
          borderRadius: theme.radius.full,
          gap: theme.spacing[2],
          minHeight: presentation.minHeight,
          paddingHorizontal: presentation.paddingHorizontal,
        },
        style,
      ]}
    >
      <StatusLead
        icon={icon}
        presentation={presentation}
        showDot={showDot}
        showIcon={showIcon}
        tone={tone}
      />
      <NativeText
        style={[
          presentation.text,
          {
            color: presentation.textColor,
            fontWeight: theme.typography.fontWeight.label,
          },
        ]}
      >
        {label}
      </NativeText>
    </View>
  );
}
StatusIndicator.displayName = "StatusIndicator";

export { statusIcons, StatusIndicator };
