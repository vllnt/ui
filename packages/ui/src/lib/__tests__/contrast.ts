/*
 * Test support, never shipped. WCAG contrast and the glass stack, with no
 * Node import, so the Storybook gate (`.storybook/vitest-gate.ts`) measures
 * text on glass in the browser by the same method as the token test
 * (`glass-contrast.test.ts`).
 *
 * The glass method is the one of the glass-default r8 recipe: an sRGB alpha
 * blend, every point from the top to the bottom of the part (0 to 1 in 0.01
 * steps), over a white, a mid-grey (#808080) and a black backdrop.
 */

export type Rgb = readonly number[];

/** A colour as 8-bit channels and an alpha between 0 and 1. */
export type Rgba = {
  alpha: number;
  rgb: Rgb;
};

/** A glass tint, drawn from its top stop to its bottom stop. */
export type GlassTint = {
  bottom: Rgba;
  top: Rgba;
};

/** The colour a stack paints over `backdrop` at `step` (0 top, 1 bottom). */
export type Stack = (backdrop: Rgb, step: number) => number[];

export const WHITE: Rgb = [255, 255, 255];

export const BACKDROPS: readonly Rgb[] = [WHITE, [128, 128, 128], [0, 0, 0]];

export const STEPS: readonly number[] = Array.from(
  { length: 101 },
  (_, index) => index / 100,
);

/** The CSS specular gradient: alpha 0.70 at 0, 0 at 0.45 and 0.12 at 1, times sheen-opacity. */
export const SPECULAR_START = 0.7;
export const SPECULAR_END = 0.12;
export const SPECULAR_BREAK = 0.45;

/** WCAG relative luminance of 8-bit sRGB channels. */
export function luminance(rgb: Rgb): number {
  const [red = 0, green = 0, blue = 0] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG contrast ratio between two 8-bit sRGB colors. */
export function contrast(first: Rgb, second: Rgb): number {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (x, y) => y - x,
  );
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

/** `color` at `alpha` over `backdrop`, unrounded like the recipe scripts. */
export function blend(backdrop: Rgb, color: Rgb, alpha: number): number[] {
  return backdrop.map(
    (channel, index) => channel * (1 - alpha) + (color[index] ?? 0) * alpha,
  );
}

function specular(step: number, start: number, end: number): number {
  return step <= SPECULAR_BREAK
    ? start * (1 - step / SPECULAR_BREAK)
    : (end * (step - SPECULAR_BREAK)) / (1 - SPECULAR_BREAK);
}

/** The tint drawn top to bottom (colour and alpha interpolated separately) with the white specular sheen over it, as the CSS draws it. */
export function gradientStack(
  tint: GlassTint,
  [specularStart, specularEnd]: readonly [number, number],
): Stack {
  const { bottom, top } = tint;
  return (backdrop, step) => {
    const alpha = top.alpha + (bottom.alpha - top.alpha) * step;
    const rgb = top.rgb.map(
      (channel, index) => channel + ((bottom.rgb[index] ?? 0) - channel) * step,
    );
    return blend(
      blend(backdrop, rgb, alpha),
      WHITE,
      specular(step, specularStart, specularEnd),
    );
  };
}

/** The tint at its top stop, with the sheen scaled by sheen-opacity, as the Penpot libraries draw it (a token cannot bind a gradient there). */
export function flatStack(tint: GlassTint, sheen: number): Stack {
  const { top } = tint;
  return (backdrop, step) =>
    blend(
      blend(backdrop, top.rgb, top.alpha),
      WHITE,
      sheen * specular(step, SPECULAR_START, SPECULAR_END),
    );
}

/** The two stacks of the shipped CSS, with the specular stops scaled by the shipped sheen-opacity. */
export function shippedStacks(
  tint: GlassTint,
  sheen: number,
): readonly Stack[] {
  return [
    gradientStack(tint, [SPECULAR_START * sheen, SPECULAR_END * sheen]),
    flatStack(tint, sheen),
  ];
}

/** Lowest `measure` of the colour each stack paints, over every backdrop and step. */
export function worstOver(
  stacks: readonly Stack[],
  measure: (background: number[]) => number,
): number {
  return Math.min(
    ...stacks.flatMap((stack) =>
      BACKDROPS.flatMap((backdrop) =>
        STEPS.map((step) => measure(stack(backdrop, step))),
      ),
    ),
  );
}

/** Lowest contrast of `foreground` over every stack, backdrop and step. */
export function worst(stacks: readonly Stack[], foreground: Rgb): number {
  return worstOver(stacks, (background) => contrast(foreground, background));
}
