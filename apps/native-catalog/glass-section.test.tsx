import {
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";
import { ThemeProvider, useTheme } from "@vllnt/ui-native";
import type { ReactNode } from "react";

import { glassRenderer } from "../../packages/ui-native/src/primitives/glass-peers";
import {
  BLUR_RENDERER,
  fakeService,
  type FakeServiceState,
  GlassHarness,
  hostsOfType,
  settlePreferences,
} from "../../packages/ui-native/src/tests/glass-fixtures";

import { GlassSection } from "./glass-section";

jest.mock("../../packages/ui-native/src/primitives/glass-peers", () => ({
  glassRenderer: jest.fn(),
}));

/** Overlays with a Show and a Hide button; each draws its panel on glass. */
const OVERLAYS = [
  { hidden: "Hide dialog", shown: "Show dialog", title: "Glass dialog" },
  { hidden: "Hide sheet", shown: "Show sheet", title: "Glass sheet" },
  { hidden: "Hide drawer", shown: "Show drawer", title: "Glass drawer" },
  { hidden: "Hide popover", shown: "Show popover", title: "Glass popover" },
  {
    hidden: "Hide shortcuts",
    shown: "Show shortcuts",
    title: "Glass shortcuts",
  },
  {
    hidden: "Hide completion",
    shown: "Show completion",
    title: "Glass completion",
  },
] as const;

/** Chrome components drawn in the section all the time, with text they show. */
const CHROME = [
  { name: "FloatingToolbar", text: "Format" },
  { name: "ContentIntro", text: "Glass intro" },
  { name: "Sidebar", text: "Glass home" },
  { name: "MetricCluster", text: "Cluster load" },
  { name: "OverviewBoard", text: "Glass board" },
  { name: "StickyMetric", text: "Sticky load" },
] as const;

/** What the platform can turn on to stop glass, one at a time. */
const PLATFORM_STATES = [
  ["Reduce Transparency", { reduceTransparency: true }],
  ["Increase Contrast", { darkerSystemColors: true }],
  ["High Text Contrast", { highTextContrast: true }],
] as const satisfies readonly (readonly [string, FakeServiceState])[];

async function renderSection(state?: FakeServiceState) {
  jest.mocked(glassRenderer).mockReturnValue(BLUR_RENDERER);
  render(
    <GlassHarness fake={fakeService(state)}>
      <GlassSection />
    </GlassHarness>,
  );
  await settlePreferences();
}

/**
 * The theme `ThemeProvider` hands out for `colorScheme`, read through
 * `useTheme`. Call it before `renderSection`, so `screen` stays on the section.
 */
function themeFor(colorScheme: "dark" | "light") {
  const { result } = renderHook(() => useTheme(), {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <ThemeProvider colorScheme={colorScheme}>{children}</ThemeProvider>
    ),
  });
  return result.current;
}

function blurViews(): number {
  return hostsOfType(screen.toJSON(), "BlurView").length;
}

/** Blur views drawn inside the component that carries `testID`. */
function blurViewsIn(testID: string): number {
  const stage = hostsOfType(screen.toJSON(), "View").find(
    (host) => host.props.testID === testID,
  );
  return hostsOfType(stage, "BlurView").length;
}

function press(name: string) {
  fireEvent.press(screen.getByRole("button", { name }));
}

describe("catalog Glass section", () => {
  it("draws the surfaces on glass by default and says so", async () => {
    const light = themeFor("light");
    await renderSection();

    expect(blurViews()).toBeGreaterThan(0);
    expect(screen.getByText("Drawn as: glass")).toBeOnTheScreen();
    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: light.glass.foreground,
    });
  });

  it("draws every surface solid when ThemeProvider glass is off", async () => {
    const light = themeFor("light");
    await renderSection();

    press("Glass off");

    expect(blurViews()).toBe(0);
    expect(screen.getByText("Drawn as: solid")).toBeOnTheScreen();
    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: light.glass.solid.foreground,
    });

    press("Glass on");
    expect(blurViews()).toBeGreaterThan(0);
    expect(screen.getByText("Drawn as: glass")).toBeOnTheScreen();
  });

  it("draws every surface solid when the material is solid", async () => {
    await renderSection();

    press("Material solid");

    expect(blurViews()).toBe(0);
    expect(screen.getByText("Drawn as: solid")).toBeOnTheScreen();

    press("Material glass");
    expect(blurViews()).toBeGreaterThan(0);
  });

  it("switches the section between the light and dark scheme", async () => {
    const [dark, light] = [themeFor("dark"), themeFor("light")];
    expect(dark.glass.foreground).not.toBe(light.glass.foreground);
    await renderSection();

    press("Dark scheme");

    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: dark.glass.foreground,
    });
    press("Light scheme");
    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: light.glass.foreground,
    });
  });

  it.each(PLATFORM_STATES)(
    "draws every surface solid and says so under %s",
    async (_name, state) => {
      await renderSection(state);

      expect(blurViews()).toBe(0);
      expect(screen.getByText("Drawn as: solid")).toBeOnTheScreen();
    },
  );

  it.each(CHROME)(
    "draws the $name on glass, then solid",
    async ({ name, text }) => {
      await renderSection();
      const testID = `glass-${name}`;

      expect(screen.getByText(text)).toBeOnTheScreen();
      expect(blurViewsIn(testID)).toBeGreaterThan(0);

      press("Material solid");
      expect(screen.getByText(text)).toBeOnTheScreen();
      expect(blurViewsIn(testID)).toBe(0);
    },
  );

  it.each(OVERLAYS)(
    "opens the $title on glass and then solid",
    async ({ hidden, shown, title }) => {
      await renderSection();
      const surfacesBefore = blurViews();

      press(shown);
      expect(screen.getByText(title)).toBeOnTheScreen();
      expect(blurViews()).toBeGreaterThan(surfacesBefore);

      press("Material solid");
      expect(screen.getByText(title)).toBeOnTheScreen();
      expect(blurViews()).toBe(0);

      press(hidden);
      expect(screen.queryByText(title)).toBeNull();
    },
  );

  it.each(["top", "right", "bottom", "left"] as const)(
    "opens the drawer from the %s when its direction button is pressed",
    async (direction) => {
      await renderSection();

      press(`Drawer from ${direction}`);
      press("Show drawer");

      expect(
        screen.getByText(`Opens from the ${direction}.`),
      ).toBeOnTheScreen();
    },
  );

  it("opens the tooltip and the select list on glass and then solid", async () => {
    await renderSection();
    const surfacesBefore = blurViews();

    press("Show glass help");
    expect(screen.getByText("Glass help body")).toBeOnTheScreen();
    expect(blurViews()).toBeGreaterThan(surfacesBefore);
    press("Close glass help");

    press("Choose glass option");
    expect(screen.getByRole("radio", { name: "Frosted" })).toBeOnTheScreen();
    expect(blurViews()).toBeGreaterThan(surfacesBefore);

    press("Material solid");
    expect(blurViews()).toBe(0);
  });
});
