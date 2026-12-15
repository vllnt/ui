import type { NativeTheme, TextTone } from "@vllnt/ui-core";
import type { Ref } from "react";
import {
  Text as NativeText,
  type Text as NativeTextInstance,
  type TextProps as NativeTextProps,
} from "react-native";

import { useTheme } from "../theme/theme-provider";

import { useGlassTextColor } from "./glass-context";
import { resolveTextColor } from "./text-color";

/** Props for {@link SurfaceText}. */
export type SurfaceTextProps = NativeTextProps & {
  readonly ref?: Ref<NativeTextInstance>;
  /** A theme type-scale entry. Defaults to `body`. */
  readonly scale?: keyof NativeTheme["typography"]["scale"];
  readonly tone?: TextTone;
  /** A theme font-weight entry. Defaults to `body`. */
  readonly weight?: keyof NativeTheme["typography"]["fontWeight"];
};

/**
 * Text for a component that sits below the `Text` atom, such as an overlay
 * panel: a theme type-scale entry in the text color of the nearest
 * `GlassSurface`, or in the theme color outside one.
 */
function SurfaceText({
  ref,
  scale = "body",
  style,
  tone = "default",
  weight = "body",
  ...props
}: SurfaceTextProps) {
  const theme = useTheme();
  const glassColor = useGlassTextColor(tone);

  return (
    <NativeText
      {...props}
      ref={ref}
      style={[
        theme.typography.scale[scale],
        {
          color: resolveTextColor(theme, tone, glassColor),
          fontWeight: theme.typography.fontWeight[weight],
        },
        style,
      ]}
    />
  );
}
SurfaceText.displayName = "SurfaceText";

export { SurfaceText };
