import { renderHook, screen } from "@testing-library/react-native";
import { darkTheme, lightTheme } from "@vllnt/ui-core";
import type { ReactNode } from "react";

import {
  BLUR_RENDERER,
  fakeService,
  GlassHarness,
  hostsOf,
  NO_RENDERER,
  settlePreferences,
} from "../tests/glass-fixtures";
import { styleOf } from "../tests/test-utils";

import { useGlassTextColor } from "./glass-context";
import { glassRenderer } from "./glass-peers";
import type { GlassRenderer } from "./glass-renderer";
import { GlassSurface } from "./glass-surface";

jest.mock("./glass-peers", () => ({ glassRenderer: jest.fn() }));

const THEMES = { dark: darkTheme, light: lightTheme } as const;
const SCHEMES = ["light", "dark"] as const;
const VARIANTS = ["regular", "dense"] as const;
const BACKDROPS = ["#ffffff", "#808080", "#000000"] as const;

/** WCAG 2.2 AA: text needs 4.5:1, a control boundary needs 3:1. */
const TEXT_RATIO = 4.5;
const BOUNDARY_RATIO = 3;

/** The color string a rendered style or hook gave, or a failure if it gave none. */
function colorOf(value: unknown): string {
  if (typeof value !== "string") throw new Error("Expected a color string");
  return value;
}

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (left, right) => right - left,
  );
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

/** A glass tint (`#rrggbbaa`) over an opaque backdrop, rounded per channel like a renderer. */
function over(glassTint: string, backdrop: string): string {
  const alpha = Number.parseInt(glassTint.slice(7, 9), 16) / 255;
  const channels = [1, 3, 5].map((offset) => {
    const top = Number.parseInt(glassTint.slice(offset, offset + 2), 16);
    const below = Number.parseInt(backdrop.slice(offset, offset + 2), 16);
    return Math.round(top * alpha + below * (1 - alpha))
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** Renders one surface with `renderer`, and reads the text colors it gives its children. */
async function renderSurface(
  scheme: (typeof SCHEMES)[number],
  variant: (typeof VARIANTS)[number],
  renderer: GlassRenderer,
) {
  const fake = fakeService();
  jest.mocked(glassRenderer).mockReturnValue(renderer);
  function wrapper({ children }: { readonly children: ReactNode }) {
    return (
      <GlassHarness colorScheme={scheme} fake={fake}>
        <GlassSurface testID="surface" variant={variant}>
          {children}
        </GlassSurface>
      </GlassHarness>
    );
  }
  const { result } = renderHook(
    () => ({
      muted: useGlassTextColor("muted"),
      text: useGlassTextColor("default"),
    }),
    { wrapper },
  );
  await settlePreferences();
  return {
    hosts: hostsOf(screen.toJSON()),
    muted: colorOf(result.current.muted),
    text: colorOf(result.current.text),
  };
}

describe("contrast helper", () => {
  it("measures black on white as 21:1 and equal colors as 1:1", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBeCloseTo(1, 5);
  });

  it("lays a tint over a backdrop by its alpha", () => {
    expect(over("#ffffff80", "#000000")).toBe("#808080");
    expect(over("#1c1c1cff", "#ffffff")).toBe("#1c1c1c");
  });
});

describe("GlassSurface solid fallback contrast", () => {
  describe.each(SCHEMES)("%s mode", (scheme) => {
    it.each(VARIANTS)(
      "keeps text and the control boundary legible on the %s surface",
      async (variant) => {
        const { hosts, muted, text } = await renderSurface(
          scheme,
          variant,
          NO_RENDERER,
        );

        const [surface] = hosts;
        const ground = colorOf(styleOf(surface).backgroundColor);
        expect(ground).toBe(
          variant === "dense"
            ? THEMES[scheme].glass.solid.tint.denseTop
            : THEMES[scheme].glass.solid.tint.top,
        );
        expect(contrast(text, ground)).toBeGreaterThanOrEqual(TEXT_RATIO);
        expect(contrast(muted, ground)).toBeGreaterThanOrEqual(TEXT_RATIO);
        expect(
          contrast(THEMES[scheme].glass.solid.input, ground),
        ).toBeGreaterThanOrEqual(BOUNDARY_RATIO);
      },
    );
  });
});

const TINT_OVER_BACKDROP = VARIANTS.flatMap((variant) =>
  BACKDROPS.map((backdrop) => [variant, backdrop] as const),
);

describe("GlassSurface glass contrast", () => {
  describe.each(SCHEMES)("%s mode", (scheme) => {
    it.each(TINT_OVER_BACKDROP)(
      "keeps text and the control boundary legible on the %s tint over %s",
      async (variant, backdrop) => {
        const { glass } = THEMES[scheme];
        const tint = variant === "dense" ? glass.tint.denseTop : glass.tint.top;
        const { hosts, muted, text } = await renderSurface(
          scheme,
          variant,
          BLUR_RENDERER,
        );

        expect(
          hosts.filter((host) => styleOf(host).backgroundColor === tint),
        ).toHaveLength(1);
        const ground = over(tint, backdrop);
        expect(contrast(text, ground)).toBeGreaterThanOrEqual(TEXT_RATIO);
        expect(contrast(muted, ground)).toBeGreaterThanOrEqual(TEXT_RATIO);
        expect(contrast(glass.input, ground)).toBeGreaterThanOrEqual(
          BOUNDARY_RATIO,
        );
      },
    );
  });
});
