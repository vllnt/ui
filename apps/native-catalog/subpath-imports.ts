/**
 * Typecheck file: per-component subpaths (`@vllnt/ui-native/<name>`) give the
 * same types as the root. Nothing imports this file, so Metro never bundles
 * it. In the workspace the root resolves to `src` and subpaths to `dist`, so
 * the app itself keeps root imports: mixing both would load two copies of the
 * theme context. Needs the renderer build (`pnpm build:renderer`).
 */
import type * as Root from "@vllnt/ui-native";
import type { Badge, BadgeProps } from "@vllnt/ui-native/badge";
import type { Button, ButtonProps } from "@vllnt/ui-native/button";
import type { Material } from "@vllnt/ui-native/material";
import type {
  ThemeProvider,
  ThemeProviderProps,
  useTheme,
} from "@vllnt/ui-native/theme";
import type { useReducedMotion } from "@vllnt/ui-native/use-reduced-motion";

type Same<TLeft, TRight> = [TLeft] extends [TRight]
  ? [TRight] extends [TLeft]
    ? true
    : false
  : false;

export const subpathTypesMatchRoot: [
  Same<typeof Badge, typeof Root.Badge>,
  Same<BadgeProps, Root.BadgeProps>,
  Same<typeof Button, typeof Root.Button>,
  Same<ButtonProps, Root.ButtonProps>,
  Same<Material, Root.Material>,
  Same<typeof ThemeProvider, typeof Root.ThemeProvider>,
  Same<ThemeProviderProps, Root.ThemeProviderProps>,
  Same<typeof useTheme, typeof Root.useTheme>,
  Same<typeof useReducedMotion, typeof Root.useReducedMotion>,
] = [true, true, true, true, true, true, true, true, true];
