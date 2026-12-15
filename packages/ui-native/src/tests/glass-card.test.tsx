import { createRef } from "react";

import { render, screen } from "@testing-library/react-native";
import { darkTheme, lightTheme } from "@vllnt/ui-core";
import { Text, type View } from "react-native";

import {
  GlassCard,
  type GlassCardProps,
} from "../components/atoms/glass-card/glass-card";
import { glassRenderer } from "../primitives/glass-peers";
import type { GlassRenderer } from "../primitives/glass-renderer";

import {
  BLUR_RENDERER,
  fakeService,
  type FakeServiceState,
  GLASS_RENDERER,
  GlassHarness,
  hostsOf,
  hostsOfType,
  NO_RENDERER,
  type RenderedHost,
  settlePreferences,
} from "./glass-fixtures";
import { styleOf } from "./test-utils";

jest.mock("../primitives/glass-peers", () => ({ glassRenderer: jest.fn() }));

const mockedRenderer = jest.mocked(glassRenderer);

const THEMES = { dark: darkTheme, light: lightTheme } as const;
const SCHEMES = ["light", "dark"] as const;

function root(): RenderedHost {
  const [host] = hostsOf(screen.toJSON());
  if (host === undefined) throw new Error("Nothing rendered");
  return host;
}

async function renderCard(
  renderer: GlassRenderer,
  props: GlassCardProps = {},
  options: {
    readonly colorScheme?: "dark" | "light";
    readonly glass?: boolean;
    readonly state?: FakeServiceState;
  } = {},
): Promise<void> {
  mockedRenderer.mockReturnValue(renderer);
  render(
    <GlassHarness
      colorScheme={options.colorScheme ?? "light"}
      fake={fakeService(options.state)}
      glass={options.glass}
    >
      <GlassCard testID="card" {...props} />
    </GlassHarness>,
  );
  await settlePreferences();
}

describe("GlassCard", () => {
  it.each(SCHEMES)(
    "draws Liquid Glass with the dense %s tint",
    async (scheme) => {
      await renderCard(GLASS_RENDERER, {}, { colorScheme: scheme });

      expect(hostsOfType(root(), "GlassView")[0]?.props.tintColor).toBe(
        THEMES[scheme].glass.tint.denseTop,
      );
    },
  );

  it("tints a backdrop blur with the dense stop", async () => {
    await renderCard(BLUR_RENDERER);

    const fills = hostsOf(root()).filter(
      (host) =>
        styleOf(host).backgroundColor === lightTheme.glass.tint.denseTop,
    );
    expect(fills).toHaveLength(1);
    expect(hostsOfType(root(), "BlurView")).toHaveLength(1);
  });

  it.each(SCHEMES)("paints the opaque dense %s tokens", async (scheme) => {
    await renderCard(NO_RENDERER, {}, { colorScheme: scheme });

    const { glass, radius } = THEMES[scheme];
    expect(styleOf(root())).toMatchObject({
      backgroundColor: glass.solid.tint.denseTop,
      borderColor: glass.solid.hairline,
      borderRadius: radius.surface,
      borderWidth: 1,
      ...glass.solid.shadow.glass,
    });
  });

  it("pads the content by 24 pt, the web p-6", async () => {
    await renderCard(NO_RENDERER);

    expect(lightTheme.spacing[6]).toBe(24);
    expect(styleOf(root()).padding).toBe(lightTheme.spacing[6]);
  });

  it("lets a style prop override the padding and keeps the rest", async () => {
    await renderCard(NO_RENDERER, { style: { margin: 4, padding: 8 } });

    expect(styleOf(root())).toMatchObject({
      backgroundColor: lightTheme.glass.solid.tint.denseTop,
      margin: 4,
      padding: 8,
    });
  });

  it("stays solid when material is solid, even with Liquid Glass available", async () => {
    await renderCard(GLASS_RENDERER, { material: "solid" });

    expect(hostsOfType(root(), "GlassView")).toEqual([]);
    expect(styleOf(root()).backgroundColor).toBe(
      lightTheme.glass.solid.tint.denseTop,
    );
  });

  it("stays solid under Reduce Transparency", async () => {
    await renderCard(
      GLASS_RENDERER,
      {},
      { state: { reduceTransparency: true } },
    );

    expect(hostsOfType(root(), "GlassView")).toEqual([]);
    expect(styleOf(root()).backgroundColor).toBe(
      lightTheme.glass.solid.tint.denseTop,
    );
  });

  it.each([
    ["Liquid Glass", GLASS_RENDERER],
    ["a backdrop blur", BLUR_RENDERER],
  ])(
    "stays solid when ThemeProvider turns glass off, with %s available",
    async (_label, renderer) => {
      await renderCard(renderer, {}, { glass: false });

      expect(hostsOfType(root(), "GlassView")).toEqual([]);
      expect(hostsOfType(root(), "BlurView")).toEqual([]);
      expect(styleOf(root()).backgroundColor).toBe(
        lightTheme.glass.solid.tint.denseTop,
      );
    },
  );

  it("stays solid when the app installs neither glass peer", async () => {
    await renderCard(NO_RENDERER);

    expect(hostsOfType(root(), "GlassView")).toEqual([]);
    expect(hostsOfType(root(), "BlurView")).toEqual([]);
  });

  it("keeps the resting shadow, not the floating one", async () => {
    await renderCard(GLASS_RENDERER);

    expect(styleOf(root())).toMatchObject(lightTheme.glass.shadow.glass);
  });

  it("adds no role, focus target or press handler of its own", async () => {
    await renderCard(GLASS_RENDERER);

    const keys = [
      "accessibilityRole",
      "accessible",
      "focusable",
      "onPress",
      "role",
    ] as const;
    expect(keys.filter((key) => root().props[key] !== undefined)).toEqual([]);
  });

  it("forwards View props, the ref and its children", async () => {
    const ref = createRef<View>();
    await renderCard(NO_RENDERER, {
      accessibilityLabel: "Details",
      children: <Text>Inside</Text>,
      ref,
    });

    expect(root().props).toMatchObject({
      accessibilityLabel: "Details",
      testID: "card",
    });
    expect(ref.current).not.toBeNull();
    expect(screen.getByText("Inside")).toBeTruthy();
  });
});
