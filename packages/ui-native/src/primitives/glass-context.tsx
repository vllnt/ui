"use client";

import { createContext, use } from "react";

import type { TextTone } from "@vllnt/ui-core";

import type { Material } from "./material";

/** The colors and material a {@link GlassSurface} gives the content inside it. */
type GlassSurfaceColors = {
  readonly foreground: string;
  readonly input: string;
  readonly material: Material;
  readonly mutedForeground: string;
};

/**
 * The nearest `GlassSurface`'s colors. It sits apart from the surface so that
 * `Text`, `Icon` and `Input` read it without importing the glass renderer, the
 * optional peers and the platform subscription: Metro bundles every module a
 * static import reaches.
 */
const GlassSurfaceContext = createContext<GlassSurfaceColors | undefined>(
  undefined,
);

/**
 * Text color the nearest `GlassSurface` sets for `tone`: the glass foreground
 * colors while glass draws, the solid ones in the fallback. It returns
 * `undefined` outside a surface, so the caller keeps its own color.
 *
 * @param tone Text tone, `default` or `muted`.
 * @returns The surface's text color, or `undefined` outside a surface.
 */
function useGlassTextColor(tone: TextTone): string | undefined {
  const colors = use(GlassSurfaceContext);
  return tone === "muted" ? colors?.mutedForeground : colors?.foreground;
}

/**
 * Border color for a control inside the nearest `GlassSurface`: the glass
 * `input` color while glass draws, the solid one in the fallback. It returns
 * `undefined` outside a surface, so the caller keeps its own color.
 *
 * @returns The surface's control border color, or `undefined` outside a surface.
 */
function useGlassInputColor(): string | undefined {
  return use(GlassSurfaceContext)?.input;
}

export type { GlassSurfaceColors };
export { GlassSurfaceContext, useGlassInputColor, useGlassTextColor };
