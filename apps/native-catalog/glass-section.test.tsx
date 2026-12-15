import { fireEvent, render, screen } from "@testing-library/react-native";
import { darkTheme, lightTheme } from "@vllnt/ui-core";

import { glassRenderer } from "../../packages/ui-native/src/primitives/glass-peers";
import {
  BLUR_RENDERER,
  fakeService,
  GlassHarness,
  hostsOfType,
  settlePreferences,
} from "../../packages/ui-native/src/tests/glass-fixtures";

import { nativeComponentNames } from "./catalog-metadata";
import { GlassSection, pendingChromeComponents } from "./glass-section";

jest.mock("../../packages/ui-native/src/primitives/glass-peers", () => ({
  glassRenderer: jest.fn(),
}));

const OVERLAYS = [
  { hidden: "Hide dialog", shown: "Show dialog", title: "Glass dialog" },
  { hidden: "Hide sheet", shown: "Show sheet", title: "Glass sheet" },
  { hidden: "Hide drawer", shown: "Show drawer", title: "Glass drawer" },
  { hidden: "Hide popover", shown: "Show popover", title: "Glass popover" },
] as const;

async function renderSection() {
  jest.mocked(glassRenderer).mockReturnValue(BLUR_RENDERER);
  render(
    <GlassHarness fake={fakeService()}>
      <GlassSection />
    </GlassHarness>,
  );
  await settlePreferences();
}

function blurViews(): number {
  return hostsOfType(screen.toJSON(), "BlurView").length;
}

function press(name: string) {
  fireEvent.press(screen.getByRole("button", { name }));
}

describe("catalog Glass section", () => {
  it("draws the surfaces on glass by default and says so", async () => {
    await renderSection();

    expect(blurViews()).toBeGreaterThan(0);
    expect(screen.getByText("Drawn as: glass")).toBeOnTheScreen();
    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: lightTheme.glass.foreground,
    });
  });

  it("draws every surface solid when ThemeProvider glass is off", async () => {
    await renderSection();

    press("Glass off");

    expect(blurViews()).toBe(0);
    expect(screen.getByText("Drawn as: solid")).toBeOnTheScreen();
    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: lightTheme.glass.solid.foreground,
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
    await renderSection();

    press("Dark scheme");

    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: darkTheme.glass.foreground,
    });
    press("Light scheme");
    expect(screen.getByText("Text on glass")).toHaveStyle({
      color: lightTheme.glass.foreground,
    });
  });

  it.each(OVERLAYS)(
    "opens the $title in place, on glass and then solid",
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

  it("keeps a spot for the chrome components that are not on glass yet", () => {
    render(<GlassSection />);

    expect(screen.getByText("Not on glass yet")).toBeOnTheScreen();
    pendingChromeComponents.forEach((name) => {
      expect(nativeComponentNames).toContain(name);
      expect(screen.getByText(name)).toBeOnTheScreen();
    });
  });
});
