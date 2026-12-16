import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import type { ReactElement } from "react";

import {
  BLUR_RENDERER,
  fakeService,
  GlassHarness,
  settlePreferences,
} from "../tests/glass-fixtures";
import { styleOf } from "../tests/test-utils";

import { CloseGlyphButton } from "./close-glyph-button";
import { glassRenderer } from "./glass-peers";
import { GlassSurface } from "./glass-surface";

jest.mock("./glass-peers", () => ({ glassRenderer: jest.fn() }));

async function renderOnGlass(element: ReactElement): Promise<void> {
  jest.mocked(glassRenderer).mockReturnValue(BLUR_RENDERER);
  render(<GlassHarness fake={fakeService()}>{element}</GlassHarness>);
  await settlePreferences();
}

const noop = (): void => undefined;

describe("CloseGlyphButton", () => {
  it("is a button named by its label and drawn as a × glyph", async () => {
    await renderOnGlass(<CloseGlyphButton label="Close" onPress={noop} />);

    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(screen.getByText("×")).toBeOnTheScreen();
  });

  it("calls onPress when pressed", async () => {
    const onPress = jest.fn();
    await renderOnGlass(<CloseGlyphButton label="Close" onPress={onPress} />);

    fireEvent.press(screen.getByRole("button", { name: "Close" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("takes the glass muted color inside a surface", async () => {
    await renderOnGlass(
      <GlassSurface>
        <CloseGlyphButton label="Close" onPress={noop} />
      </GlassSurface>,
    );

    expect(styleOf(screen.getByText("×")).color).toBe(
      lightTheme.glass.mutedForeground,
    );
  });

  it("takes the caller's style, to pin it to a corner", async () => {
    await renderOnGlass(
      <CloseGlyphButton
        label="Close"
        onPress={noop}
        style={{ position: "absolute", right: 8, top: 8 }}
      />,
    );

    expect(
      styleOf(screen.getByRole("button", { name: "Close" })),
    ).toMatchObject({ position: "absolute", right: 8, top: 8 });
  });
});
