"use client";

import type { ReactNode, Ref } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";

import { decorativeProps } from "../../../primitives/accessibility";
import { withAlpha } from "../../../primitives/color-alpha";
import { fontFamilyStyle } from "../../../primitives/font-family";
import { useGlassTextColor } from "../../../primitives/glass-context";
import { resolveTextColor } from "../../../primitives/text-color";
import { useTheme } from "../../../theme/theme-provider";

/**
 * Platform whose modifier labels a `shortcut` expands to. `auto` follows the
 * device: iOS and macOS show the Mac labels, every other platform the Windows
 * ones. On react-native-web `Platform.OS` is `web`, so `auto` shows `Ctrl` even
 * in a Mac browser; pass `platform="mac"` there.
 */
export type KbdPlatform = "auto" | "mac" | "win";

/** Key size. The type scale step and the smallest cap size follow it. */
export type KbdSize = "lg" | "md" | "sm";

/** Key look: a cap, bare keys in brackets, or a chip for a glass surface. */
export type KbdVariant = "bracket" | "default" | "glass";

/** Props for the native Kbd. The View props and the ref go on the outer view. */
export type KbdProps = Omit<ViewProps, "children"> & {
  /** Explicit key content. Takes precedence over `shortcut`. */
  readonly children?: ReactNode;
  /**
   * Platform that expands the `shortcut` modifiers. It has no effect on
   * `children`. Defaults to `auto`.
   */
  readonly platform?: KbdPlatform;
  readonly ref?: Ref<View>;
  /**
   * Shortcut string such as `"mod+k"` or `"ctrl+shift+p"`. The `mod` token
   * expands to `⌘` on Mac and to `Ctrl` elsewhere.
   */
  readonly shortcut?: string;
  /** Defaults to `md`. */
  readonly size?: KbdSize;
  /** Defaults to `default`. */
  readonly variant?: KbdVariant;
};

type Look = {
  readonly bracket: string;
  readonly cap: ViewStyle;
  readonly text: TextStyle;
};

const SIZES = {
  lg: { minHeight: 28, minWidth: 28, paddingHorizontal: 8, scale: "bodySmall" },
  md: { minHeight: 20, minWidth: 20, paddingHorizontal: 6, scale: "caption" },
  sm: { minHeight: 16, minWidth: 16, paddingHorizontal: 4, scale: "label" },
} as const;

const COMMAND_GLYPH = "⌘";
const COMMAND_NAME = "Command";
const SHORTCUT_SEPARATOR = "+";
const GLASS_FILL_ALPHA = 0.09;
const GLASS_TEXT_ALPHA = 0.75;

const MODIFIER_LABELS = {
  alt: { mac: "⌥", other: "Alt" },
  ctrl: { mac: "⌃", other: "Ctrl" },
  meta: { mac: "⌘", other: "Win" },
  mod: { mac: "⌘", other: "Ctrl" },
  shift: { mac: "⇧", other: "Shift" },
} as const;

const SPECIAL_KEY_LABELS: Readonly<Record<string, string>> = {
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  arrowup: "↑",
  backspace: "⌫",
  delete: "⌦",
  enter: "↵",
  escape: "Esc",
  return: "↵",
  space: "Space",
  tab: "⇥",
};

const styles = StyleSheet.create({
  shortcut: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
});

function isMacPlatform(): boolean {
  return Platform.OS === "ios" || Platform.OS === "macos";
}

function isModifier(value: string): value is keyof typeof MODIFIER_LABELS {
  return Object.hasOwn(MODIFIER_LABELS, value);
}

function formatToken(token: string, mac: boolean): string {
  const lowered = token.toLowerCase();
  if (isModifier(lowered)) {
    const labels = MODIFIER_LABELS[lowered];
    return mac ? labels.mac : labels.other;
  }
  const special = SPECIAL_KEY_LABELS[lowered];
  if (special !== undefined) return special;
  return token.length === 1 ? token.toUpperCase() : token;
}

type ShortcutKey = { readonly id: string; readonly label: string };

/** The keys of a shortcut, each with an id that stays unique when a key repeats. */
function shortcutKeys(shortcut: string, mac: boolean): ShortcutKey[] {
  const seen = new Map<string, number>();
  return shortcut
    .split(SHORTCUT_SEPARATOR)
    .map((token) => token.trim())
    .filter(Boolean)
    .map((token) => {
      const label = formatToken(token, mac);
      const count = (seen.get(label) ?? 0) + 1;
      seen.set(label, count);
      return { id: `${label}-${String(count)}`, label };
    });
}

function describeLabel(label: string): string {
  return label === COMMAND_GLYPH ? COMMAND_NAME : label;
}

function useLook(size: KbdSize, variant: KbdVariant): Look {
  const theme = useTheme();
  const glassColor = useGlassTextColor("default");
  const foreground = resolveTextColor(theme, "default", glassColor);
  const bracket = resolveTextColor(theme, "muted", useGlassTextColor("muted"));
  const { minHeight, minWidth, paddingHorizontal, scale } = SIZES[size];
  const cap: ViewStyle = {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    minHeight,
    minWidth,
    paddingHorizontal,
  };
  const text: TextStyle = {
    ...theme.typography.scale[scale],
    ...fontFamilyStyle("mono"),
    color: foreground,
    fontWeight: theme.typography.fontWeight.label,
  };
  if (variant === "glass") {
    return {
      bracket,
      cap: {
        ...cap,
        backgroundColor: withAlpha(foreground, GLASS_FILL_ALPHA),
        borderRadius: theme.radius.sm,
      },
      text: { ...text, color: withAlpha(foreground, GLASS_TEXT_ALPHA) },
    };
  }
  if (variant === "bracket") {
    return {
      bracket,
      cap: { ...cap, gap: 2 },
      text,
    };
  }
  return {
    bracket,
    cap: {
      ...cap,
      backgroundColor: theme.colors.muted,
      borderBottomWidth: 2,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.sm,
      borderWidth: 1,
    },
    text,
  };
}

type KeyProps = Omit<ViewProps, "children"> & {
  readonly children?: ReactNode;
  readonly look: Look;
  readonly ref?: Ref<View>;
  readonly variant: KbdVariant;
};

function Bracket({ children, look }: { children: string; look: Look }) {
  return (
    <Text {...decorativeProps} style={[look.text, { color: look.bracket }]}>
      {children}
    </Text>
  );
}

function Key({ children, look, ref, style, variant, ...props }: KeyProps) {
  const content =
    typeof children === "string" || typeof children === "number" ? (
      <Text style={look.text}>{children}</Text>
    ) : (
      children
    );
  return (
    <View {...props} ref={ref} style={[look.cap, style]}>
      {variant === "bracket" ? <Bracket look={look}>[</Bracket> : null}
      {content}
      {variant === "bracket" ? <Bracket look={look}>]</Bracket> : null}
    </View>
  );
}
Key.displayName = "Key";

/**
 * Keyboard key indicator, the native twin of web `Kbd`. It shows one key for
 * `children`, or expands a `shortcut` string with the modifier labels of the
 * platform. The `bracket` variant drops the key cap and wraps each key in
 * decorative brackets. The `glass` variant is a chip for a glass surface: a 9 %
 * wash of the surface foreground with 75 % text and no border. Place it on
 * the dense tint of a glass surface, because 75 % text falls under 4.5:1
 * contrast on the default tint.
 *
 * A `shortcut` reads as one image whose label joins the keys, such as
 * "Command + K". The label spells `⌘` as Command and reads every other key
 * as shown. Pass `accessibilityLabel` to localize or spell out the keys. A key
 * built from `children` stays plain text. The key is not interactive, so it has
 * no 44 pt target. It keeps a base size and grows with the user's font scale.
 */
function Kbd({
  accessibilityLabel,
  children,
  platform = "auto",
  ref,
  shortcut,
  size = "md",
  style,
  variant = "default",
  ...props
}: KbdProps) {
  const look = useLook(size, variant);
  if (children !== undefined || !shortcut) {
    return (
      <Key
        {...props}
        accessibilityLabel={accessibilityLabel}
        look={look}
        ref={ref}
        style={style}
        variant={variant}
      >
        {children}
      </Key>
    );
  }
  const mac = platform === "auto" ? isMacPlatform() : platform === "mac";
  const keys = shortcutKeys(shortcut, mac);
  return (
    <View
      {...props}
      accessibilityLabel={
        accessibilityLabel ??
        keys.map(({ label }) => describeLabel(label)).join(" + ")
      }
      accessibilityRole="image"
      accessible
      ref={ref}
      style={[styles.shortcut, style]}
    >
      {keys.map(({ id, label }) => (
        <Key key={id} look={look} variant={variant}>
          {label}
        </Key>
      ))}
    </View>
  );
}
Kbd.displayName = "Kbd";

export { Kbd };
