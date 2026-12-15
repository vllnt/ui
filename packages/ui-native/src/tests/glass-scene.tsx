import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type { TextStyle } from "react-native";

import { glassRenderer } from "../primitives/glass-peers";

import {
  BLUR_RENDERER,
  fakeService,
  type FakeServiceState,
  GlassHarness,
  hostsOfType,
  settlePreferences,
} from "./glass-fixtures";
import { styleOf } from "./test-utils";

/** The device and theme a glass test renders on. */
export type Scene = {
  readonly colorScheme?: "dark" | "light";
  readonly glass?: boolean;
  readonly state?: FakeServiceState;
};

/**
 * Renders `element` on a device that draws a backdrop blur and waits for the
 * fake platform preferences to answer. The test file must replace
 * `glass-peers` with `jest.mock("../primitives/glass-peers", () => ({
 * glassRenderer: jest.fn() }))`, so the peers never load.
 */
export async function renderOnGlass(
  element: ReactElement,
  scene: Scene = {},
): Promise<void> {
  jest.mocked(glassRenderer).mockReturnValue(BLUR_RENDERER);
  render(
    <GlassHarness
      colorScheme={scene.colorScheme ?? "light"}
      fake={fakeService(scene.state)}
      glass={scene.glass}
    >
      {element}
    </GlassHarness>,
  );
  await settlePreferences();
}

/** The count of backdrop blur layers the rendered tree draws. */
export function blurLayers(): number {
  return hostsOfType(screen.toJSON(), "BlurView").length;
}

/** The flattened style of every rendered `View`, in render order. */
export function viewStyles(): readonly TextStyle[] {
  return hostsOfType(screen.toJSON(), "View").map((host) => styleOf(host));
}

/** The `color` of the rendered text node that shows `text`. */
export function colorOf(text: string): unknown {
  return styleOf(screen.getByText(text)).color;
}
