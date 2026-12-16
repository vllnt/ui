import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Banner } from "../components/atoms/banner/banner";
import { StatusIndicator } from "../components/atoms/status-indicator/status-indicator";

import { iconContrast } from "./__tests__/class-contrast";
import { type Mode, PRODUCT_THEMES } from "./__tests__/theme-colors";
import { GRAPHIC_CONTRAST, MODES } from "./__tests__/token-contrast";
import { THEME_PRESETS } from "./theme-presets";

/*
 * WCAG 1.4.11 for the status icons: the glyph of a StatusIndicator pill and of
 * a Banner has to read at 3:1 against its own pill or bar, light and dark, in
 * every state. The test renders each state and variant, then measures the
 * classes the component emits in the shipped default theme, every preset and
 * the product themes (see __tests__/class-contrast).
 */

const TONES = ["danger", "info", "neutral", "success", "warning"] as const;
const PILLS = ["outline", "soft", "solid"] as const;
const BANNERS = ["destructive", "info", "success", "warning"] as const;

const THEMES = [...THEME_PRESETS.map(({ name }) => name), ...PRODUCT_THEMES];

const CASES = THEMES.flatMap((theme) =>
  MODES.map((mode) => [theme, mode] as const),
);

/** The ratio of the rendered `mark` glyph over the element that holds it. */
function measured(container: HTMLElement, mode: Mode, theme: string): number {
  const root = container.firstElementChild;
  const icon = screen.getByTestId("mark").parentElement;
  if (!root || !icon) throw new Error("The component rendered no icon");
  return iconContrast({ icon, root }, mode, theme);
}

function below(cases: readonly { name: string; ratio: number }[]): string[] {
  return cases
    .filter(({ ratio }) => ratio < GRAPHIC_CONTRAST)
    .map(({ name, ratio }) => `${name}: ${ratio.toFixed(2)}:1`);
}

function pillCases(mode: Mode, theme: string) {
  return TONES.flatMap((tone) =>
    PILLS.map((variant) => {
      const { container, unmount } = render(
        <StatusIndicator
          icon={<svg data-testid="mark" />}
          tone={tone}
          variant={variant}
        >
          State
        </StatusIndicator>,
      );
      const ratio = measured(container, mode, theme);
      unmount();
      return { name: `${tone} ${variant}`, ratio };
    }),
  );
}

function bannerCases(mode: Mode, theme: string) {
  return BANNERS.map((variant) => {
    const { container, unmount } = render(
      <Banner icon={<svg data-testid="mark" />} variant={variant}>
        Message
      </Banner>,
    );
    const ratio = measured(container, mode, theme);
    unmount();
    return { name: variant, ratio };
  });
}

describe("status icon contrast", () => {
  it("covers the default theme, every preset and the product themes", () => {
    expect(THEMES).toContain("default");
    expect(THEMES).toEqual([...new Set(THEMES)]);
  });
});

describe.each(CASES)("%s theme (%s): status icons", (theme, mode) => {
  it("keeps the StatusIndicator icon at 3:1 on its pill in every tone and variant", () => {
    expect(below(pillCases(mode, theme))).toEqual([]);
  });

  it("keeps the Banner icon at 3:1 on its bar in every variant", () => {
    expect(below(bannerCases(mode, theme))).toEqual([]);
  });
});
