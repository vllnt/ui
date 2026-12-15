import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Banner } from "../components/atoms/banner/banner";
import {
  statusIcons,
  StatusIndicator,
} from "../components/atoms/status-indicator/status-indicator";

import { iconContrast, textContrast } from "./__tests__/class-contrast";
import { type Mode, PRODUCT_THEMES } from "./__tests__/theme-colors";
import { GRAPHIC_CONTRAST, MODES } from "./__tests__/token-contrast";
import { THEME_PRESETS } from "./theme-presets";

/*
 * WCAG 1.4.11 for the status icons: the glyph of a StatusIndicator pill and of
 * a Banner has to read at 3:1 against its own pill or bar, light and dark, in
 * every state. WCAG 1.4.3 for the Banner text: 4.5:1 on its own tint. The test
 * renders each state and variant, then measures the classes the component
 * emits in the shipped default theme, every preset and the product themes (see
 * __tests__/class-contrast).
 *
 * The original report is dark mode, the presets and the Banner warning icon;
 * main's pills in the default light theme already pass.
 */

const TONES = ["danger", "info", "neutral", "success", "warning"] as const;
const PILLS = ["outline", "soft", "solid"] as const;
const BANNERS = [
  "destructive",
  "info",
  "neutral",
  "success",
  "warning",
] as const;
const LAYOUTS = ["bar", "card"] as const;

const THEMES = [...THEME_PRESETS.map(({ name }) => name), ...PRODUCT_THEMES];

const CASES = THEMES.flatMap((theme) =>
  MODES.map((mode) => [theme, mode] as const),
);

/** The tone whose glyph a Banner variant takes, as the docs pair them. */
const BANNER_TONES = {
  destructive: "danger",
  info: "info",
  neutral: "neutral",
  success: "success",
  warning: "warning",
} as const;

/** The ratio of the rendered glyph over the element that holds it. */
function measured(container: HTMLElement, mode: Mode, theme: string): number {
  const root = container.firstElementChild;
  const icon = container.querySelector<HTMLElement>('[aria-hidden="true"]');
  if (!root || !icon) throw new Error("The component rendered no icon");
  return iconContrast({ icon, root }, mode, theme);
}

/** The WCAG 1.4.3 ratio for normal-size text. */
const TEXT_CONTRAST = 4.5;

function below(
  cases: readonly { name: string; ratio: number }[],
  minimum: number,
): string[] {
  return cases
    .filter(({ ratio }) => ratio < minimum)
    .map(({ name, ratio }) => `${name}: ${ratio.toFixed(2)}:1`);
}

function pillCases(mode: Mode, theme: string) {
  return TONES.flatMap((tone) =>
    PILLS.flatMap((variant) => {
      const custom = render(
        <StatusIndicator icon={<svg />} tone={tone} variant={variant}>
          State
        </StatusIndicator>,
      );
      const customRatio = measured(custom.container, mode, theme);
      custom.unmount();
      const glyph = render(
        <StatusIndicator showIcon tone={tone} variant={variant}>
          State
        </StatusIndicator>,
      );
      const glyphRatio = measured(glyph.container, mode, theme);
      glyph.unmount();
      return [
        { name: `${tone} ${variant}`, ratio: customRatio },
        { name: `${tone} ${variant} glyph`, ratio: glyphRatio },
      ];
    }),
  );
}

/** The ratio of the Banner's own text over its tint. */
function measuredText(
  container: HTMLElement,
  mode: Mode,
  theme: string,
): number {
  const root = container.firstElementChild;
  if (!root) throw new Error("The component rendered nothing");
  return textContrast(root, mode, theme);
}

function bannerCases(measure: (container: HTMLElement) => number) {
  return BANNERS.flatMap((variant) =>
    LAYOUTS.map((layout) => {
      const Glyph = statusIcons[BANNER_TONES[variant]];
      const { container, unmount } = render(
        <Banner icon={<Glyph />} layout={layout} variant={variant}>
          Message
        </Banner>,
      );
      const ratio = measure(container);
      unmount();
      return { name: `${variant} ${layout}`, ratio };
    }),
  );
}

describe("status icon contrast", () => {
  it("covers the default theme, every preset and the product themes", () => {
    expect(THEMES).toContain("default");
    expect(THEMES).toEqual([...new Set(THEMES)]);
  });
});

describe.each(CASES)("%s theme (%s): status icons", (theme, mode) => {
  it("keeps the StatusIndicator icon at 3:1 on its pill in every tone and variant", () => {
    expect(below(pillCases(mode, theme), GRAPHIC_CONTRAST)).toEqual([]);
  });

  it("keeps the Banner icon at 3:1 on its bar in every variant", () => {
    expect(
      below(
        bannerCases((container) => measured(container, mode, theme)),
        GRAPHIC_CONTRAST,
      ),
    ).toEqual([]);
  });

  it("keeps the Banner text at 4.5:1 on its own tint in every variant", () => {
    expect(
      below(
        bannerCases((container) => measuredText(container, mode, theme)),
        TEXT_CONTRAST,
      ),
    ).toEqual([]);
  });
});
