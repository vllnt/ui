"use client";

import { type ComponentType, type Ref, use, useMemo } from "react";

import type { ThemeColorScheme } from "@vllnt/ui-core";
import {
  type StyleProp,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";

import { useTheme } from "../theme/theme-provider";

import { type GlassSurfaceColors, GlassSurfaceContext } from "./glass-context";
import { glassRenderer } from "./glass-peers";
import type {
  BlurViewProps,
  GlassRenderer,
  GlassViewProps,
} from "./glass-renderer";
import type { MaterialProps } from "./material";
import { useGlassAvailability } from "./use-glass-availability";

/** Props for {@link GlassSurface}. */
export type GlassSurfaceProps = MaterialProps &
  ViewProps & {
    /** Draws the stronger `glassFloating` shadow, for docks, menus and sheets. */
    readonly elevated?: boolean;
    /**
     * Edges that draw the hairline, on glass and on the solid fallback alike.
     * Defaults to all four; an empty list draws none. Meant for square
     * corners: Android draws a border with different widths per side and a
     * corner radius unevenly, so check a rounded surface on a device.
     */
    readonly hairlineEdges?: readonly ("bottom" | "left" | "right" | "top")[];
    readonly ref?: Ref<View>;
    /**
     * `dense` uses the denser tint for panels with body text, muted text or a
     * control border. Defaults to `regular`.
     */
    readonly variant?: "dense" | "regular";
  };

type DrawnGlass = Exclude<GlassRenderer, { readonly kind: "none" }>;

const solidRenderer: GlassRenderer = { kind: "none" };

/**
 * `expo-blur` takes an intensity from 1 to 100. On Android it divides the
 * intensity by `blurReductionFactor` (4 by default) to get a radius, so this
 * package multiplies the token radius by 4 to land on the same radius. The
 * default token (20) gives 80; the largest blur token (24) would give 96.
 */
const BLUR_INTENSITY_PER_RADIUS = 4;

function blurIntensity(radius: number): number {
  return radius * BLUR_INTENSITY_PER_RADIUS;
}

/** The border widths of a hairline on `edges`, or on all four when unset. */
function hairlineWidths(edges: GlassSurfaceProps["hairlineEdges"]): ViewStyle {
  if (edges === undefined) return { borderWidth: 1 };
  return {
    borderBottomWidth: edges.includes("bottom") ? 1 : 0,
    borderLeftWidth: edges.includes("left") ? 1 : 0,
    borderRightWidth: edges.includes("right") ? 1 : 0,
    borderTopWidth: edges.includes("top") ? 1 : 0,
  };
}

/** The corner radii of `style`, for the layers that must follow the surface. */
function cornerRadii(style: ViewStyle): ViewStyle {
  return {
    borderBottomLeftRadius: style.borderBottomLeftRadius,
    borderBottomRightRadius: style.borderBottomRightRadius,
    borderRadius: style.borderRadius,
    borderTopLeftRadius: style.borderTopLeftRadius,
    borderTopRightRadius: style.borderTopRightRadius,
  };
}

/**
 * Whether the corner radii differ from one corner to the next. iOS clips
 * mixed radii with a layer mask, and a mask on a parent of a blur or glass
 * view can break its effect, so those radii go on the view itself.
 */
function hasMixedCorners(corners: ViewStyle): boolean {
  return [
    corners.borderBottomLeftRadius,
    corners.borderBottomRightRadius,
    corners.borderTopLeftRadius,
    corners.borderTopRightRadius,
  ].some((radius) => radius !== undefined);
}

type GlassEffectLayerProps = {
  readonly colorScheme: ThemeColorScheme;
  readonly corners: ViewStyle;
  readonly glassView: ComponentType<GlassViewProps>;
  readonly tint: string;
};

/** Apple Liquid Glass, tinted with the token tint. */
function GlassEffectLayer({
  colorScheme,
  corners,
  glassView: GlassView,
  tint,
}: GlassEffectLayerProps) {
  return (
    <GlassView
      colorScheme={colorScheme}
      glassEffectStyle="regular"
      style={[StyleSheet.absoluteFill, corners]}
      tintColor={tint}
    />
  );
}
GlassEffectLayer.displayName = "GlassEffectLayer";

type BlurLayerProps = {
  readonly blurView: ComponentType<BlurViewProps>;
  readonly colorScheme: ThemeColorScheme;
  readonly corners: ViewStyle;
  readonly radius: number;
  readonly tint: string;
};

/** A backdrop blur with the token tint over it. */
function BlurLayer({
  blurView: BlurView,
  colorScheme,
  corners,
  radius,
  tint,
}: BlurLayerProps) {
  return (
    <>
      <BlurView
        intensity={blurIntensity(radius)}
        style={[StyleSheet.absoluteFill, corners]}
        tint={colorScheme}
      />
      <View
        style={[StyleSheet.absoluteFill, corners, { backgroundColor: tint }]}
      />
    </>
  );
}
BlurLayer.displayName = "BlurLayer";

type GlassBackdropProps = {
  readonly blurRadius: number;
  readonly colorScheme: ThemeColorScheme;
  readonly corners: ViewStyle;
  readonly hairline: string;
  readonly hairlineEdges: GlassSurfaceProps["hairlineEdges"];
  readonly renderer: DrawnGlass;
  readonly tint: string;
};

/**
 * The decorative layers behind a glass surface's children: the blur or glass
 * view at the corner radii, then the hairline on top. Screen readers and
 * touches skip both. The parent layer clips one radius on every corner; mixed
 * radii sit on the views themselves, with no clip above them.
 */
function GlassBackdrop({
  blurRadius,
  colorScheme,
  corners,
  hairline,
  hairlineEdges,
  renderer,
  tint,
}: GlassBackdropProps) {
  return (
    <>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          corners,
          hasMixedCorners(corners) ? null : { overflow: "hidden" },
        ]}
      >
        {renderer.kind === "glass" ? (
          <GlassEffectLayer
            colorScheme={colorScheme}
            corners={corners}
            glassView={renderer.glassView}
            tint={tint}
          />
        ) : (
          <BlurLayer
            blurView={renderer.blurView}
            colorScheme={colorScheme}
            corners={corners}
            radius={blurRadius}
            tint={tint}
          />
        )}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          corners,
          hairlineWidths(hairlineEdges),
          { borderColor: hairline },
        ]}
      />
    </>
  );
}
GlassBackdrop.displayName = "GlassBackdrop";

/**
 * Static container that draws the glass material: Apple Liquid Glass on iOS 26+
 * when `expo-glass-effect` is present, else a backdrop blur (`expo-blur`)
 * under the token tint, plus a hairline border and a shadow. It falls back to
 * the opaque solid tokens when `material="solid"`, inside a solid surface,
 * under Reduce Transparency or a high-contrast setting, when `ThemeProvider`
 * sets `glass={false}`, and when neither peer is present. The platform
 * preferences come from the one subscription `ThemeProvider` holds, so a
 * surface outside a `ThemeProvider` stays solid.
 *
 * It never responds to press or hover and adds no accessibility role. Set the
 * corner radii with `style`: `borderRadius` and the four physical corners
 * (`borderTopLeftRadius` and so on) reach the glass and the hairline. Pick the
 * hairline edges with `hairlineEdges`, not with border widths in `style`. The
 * surface does not clip its children, because a clip would cut the iOS shadow.
 */
function GlassSurface({
  children,
  elevated = false,
  hairlineEdges,
  material = "glass",
  ref,
  style,
  variant = "regular",
  ...props
}: GlassSurfaceProps) {
  const theme = useTheme();
  const parent = use(GlassSurfaceContext);
  const available = useGlassAvailability();
  const renderer =
    material === "glass" && parent?.material !== "solid" && available
      ? glassRenderer()
      : solidRenderer;
  const tokens = renderer.kind === "none" ? theme.glass.solid : theme.glass;
  const tint = variant === "dense" ? tokens.tint.denseTop : tokens.tint.top;
  const solidLook =
    renderer.kind === "none"
      ? {
          backgroundColor: tint,
          borderColor: tokens.hairline,
          ...hairlineWidths(hairlineEdges),
        }
      : undefined;
  const surfaceStyle: StyleProp<ViewStyle> = [
    { borderRadius: theme.radius.surface },
    solidLook,
    elevated ? tokens.shadow.glassFloating : tokens.shadow.glass,
    style,
  ];
  const colors = useMemo<GlassSurfaceColors>(
    () => ({
      foreground: tokens.foreground,
      input: tokens.input,
      material: renderer.kind === "none" ? "solid" : "glass",
      mutedForeground: tokens.mutedForeground,
    }),
    [renderer.kind, tokens.foreground, tokens.input, tokens.mutedForeground],
  );

  return (
    <View {...props} ref={ref} style={surfaceStyle}>
      {renderer.kind === "none" ? undefined : (
        <GlassBackdrop
          blurRadius={theme.glass.blur.default}
          colorScheme={theme.colorScheme}
          corners={cornerRadii(StyleSheet.flatten(surfaceStyle))}
          hairline={tokens.hairline}
          hairlineEdges={hairlineEdges}
          renderer={renderer}
          tint={tint}
        />
      )}
      <GlassSurfaceContext value={colors}>{children}</GlassSurfaceContext>
    </View>
  );
}
GlassSurface.displayName = "GlassSurface";

export { GlassSurface };
