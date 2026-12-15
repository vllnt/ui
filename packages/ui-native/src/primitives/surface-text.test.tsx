import { render, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import type { ReactElement } from "react";

import {
  BLUR_RENDERER,
  fakeService,
  GlassHarness,
  settlePreferences,
} from "../tests/glass-fixtures";
import { styleOf } from "../tests/test-utils";

import { glassRenderer } from "./glass-peers";
import { GlassSurface } from "./glass-surface";
import { SurfaceText } from "./surface-text";

jest.mock("./glass-peers", () => ({ glassRenderer: jest.fn() }));

async function renderOnGlass(element: ReactElement): Promise<void> {
  jest.mocked(glassRenderer).mockReturnValue(BLUR_RENDERER);
  render(<GlassHarness fake={fakeService()}>{element}</GlassHarness>);
  await settlePreferences();
}

describe("SurfaceText", () => {
  it("takes the glass text colors inside a surface", async () => {
    await renderOnGlass(
      <GlassSurface>
        <SurfaceText>Body</SurfaceText>
        <SurfaceText tone="muted">Hint</SurfaceText>
      </GlassSurface>,
    );
    expect(styleOf(screen.getByText("Body")).color).toBe(
      lightTheme.glass.foreground,
    );
    expect(styleOf(screen.getByText("Hint")).color).toBe(
      lightTheme.glass.mutedForeground,
    );
  });

  it("takes the theme text colors outside a surface", async () => {
    await renderOnGlass(
      <>
        <SurfaceText>Body</SurfaceText>
        <SurfaceText tone="muted">Hint</SurfaceText>
      </>,
    );
    expect(styleOf(screen.getByText("Body")).color).toBe(
      lightTheme.colors.foreground,
    );
    expect(styleOf(screen.getByText("Hint")).color).toBe(
      lightTheme.colors.mutedForeground,
    );
  });

  it("sets the type scale and weight the caller names", async () => {
    await renderOnGlass(
      <SurfaceText scale="bodyLarge" weight="heading">
        Title
      </SurfaceText>,
    );
    const style = styleOf(screen.getByText("Title"));
    expect(style.fontSize).toBe(lightTheme.typography.scale.bodyLarge.fontSize);
    expect(style.fontWeight).toBe(lightTheme.typography.fontWeight.heading);
  });

  it("passes accessibility props to the text", async () => {
    await renderOnGlass(
      <SurfaceText accessibilityRole="header">Title</SurfaceText>,
    );
    expect(screen.getByRole("header")).toBeTruthy();
  });
});
