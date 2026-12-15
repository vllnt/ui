import { contrast } from "./contrast";
import { type Mode, oklchToRgb, palette, token } from "./theme-colors";

/*
 * Test support, never shipped. The contrast of a theme token over the page
 * background, from the shipped default theme, as the browser renders it.
 */

export const MODES: readonly Mode[] = ["light", "dark"];

/** WCAG 1.4.11: a graphic a reader needs reads at 3:1 against its surroundings. */
export const GRAPHIC_CONTRAST = 3;

/** Contrast of `--first` against `--second` in the default theme. */
export function pairContrast(
  first: string,
  second: string,
  mode: Mode,
): number {
  const colors = palette("default", mode);
  return contrast(
    oklchToRgb(token(colors, first)),
    oklchToRgb(token(colors, second)),
  );
}

/** Contrast of `--name` over `--background` in the default theme. */
export function tokenContrast(name: string, mode: Mode): number {
  return pairContrast(name, "background", mode);
}

/** The lowest contrast of `--name` over `--background`, across light and dark. */
export function lowestContrast(name: string): number {
  return Math.min(...MODES.map((mode) => tokenContrast(name, mode)));
}

/** The theme token a `stroke-*` or `bg-*` class reads, or `undefined` for a variant or arbitrary class. */
export function classToken(
  classes: string,
  utility: string,
): string | undefined {
  return classes
    .split(/\s+/)
    .find((name) => name.startsWith(`${utility}-`) && !name.includes("["))
    ?.slice(utility.length + 1);
}
