import { describe, expect, it } from "vitest";

import { contrast } from "./__tests__/contrast";
import {
  type Mode,
  oklchToRgb,
  type Palette,
  palette,
  PRODUCT_THEMES,
  token,
} from "./__tests__/theme-colors";
import { THEME_PRESETS } from "./theme-presets";

/*
 * WCAG 1.4.3 for the StatusIndicator tone pills, from the shipped theme CSS
 * (default.css, every preset in presets.css and the product themes), light and
 * dark. Text needs 4.5:1 on each variant:
 * - outline: the tone on the page background;
 * - soft: the tone on the tone at 10 % over the page background (`bg-<tone>/10`,
 *   an sRGB alpha blend as browsers draw it);
 * - solid: the tone's foreground on the tone.
 */

const TEXT_MINIMUM = 4.5;

/** The soft fill of `statusIndicatorVariants`: `bg-<tone>/10`. */
const SOFT_FILL = 0.1;

const MODES = ["light", "dark"] as const satisfies readonly Mode[];

/** The tokens behind the StatusIndicator tones (`danger` draws `destructive`). */
const TONE_TOKENS = ["destructive", "info", "success", "warning"] as const;

const THEMES = [...THEME_PRESETS.map(({ name }) => name), ...PRODUCT_THEMES];

function rgb(colors: Palette, name: string): number[] {
  return oklchToRgb(token(colors, name));
}

function over(
  backdrop: readonly number[],
  color: readonly number[],
  alpha: number,
): number[] {
  return backdrop.map(
    (channel, index) => channel * (1 - alpha) + (color[index] ?? 0) * alpha,
  );
}

/** The text contrast of each variant for one tone token. */
function pills(colors: Palette, name: string, fill: number) {
  const background = rgb(colors, "background");
  const tone = rgb(colors, name);
  return {
    outline: contrast(tone, background),
    soft: contrast(tone, over(background, tone, fill)),
    solid: contrast(rgb(colors, `${name}-foreground`), tone),
  };
}

const CASES = THEMES.flatMap((theme) =>
  MODES.flatMap((mode) =>
    TONE_TOKENS.map((name) => [theme, mode, name] as const),
  ),
);

describe("StatusIndicator tone contrast", () => {
  it("covers every preset and product theme", () => {
    expect(THEMES).toContain("default");
    expect(THEMES.length).toBe(THEME_PRESETS.length + PRODUCT_THEMES.length);
  });

  it.each(CASES)(
    "%s (%s): %s text stays at 4.5:1 on outline, soft and solid",
    (theme, mode, name) => {
      const ratios = pills(palette(theme, mode), name, SOFT_FILL);
      const failing = Object.entries(ratios)
        .filter(([, ratio]) => ratio < TEXT_MINIMUM)
        .map(([variant, ratio]) => `${variant} ${ratio.toFixed(2)}`);
      expect(failing).toEqual([]);
    },
  );
});

describe("why the soft fill is 10 %", () => {
  it("fails light danger text in the default theme at 15 %", () => {
    expect(
      pills(palette("default", "light"), "destructive", 0.15).soft,
    ).toBeLessThan(TEXT_MINIMUM);
  });
});
