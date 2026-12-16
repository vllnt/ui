import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { ZoomHUD } from "./zoom-hud";

const meta = {
  args: {
    zoom: 1,
  },
  component: ZoomHUD,
  title: "Overlay/ZoomHUD",
} satisfies Meta<typeof ZoomHUD>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const ZOOM_STEP = 0.25;

function ZoomControls() {
  const [zoom, setZoom] = React.useState(1);
  return (
    <ZoomHUD
      onReset={() => {
        setZoom(1);
      }}
      onZoomIn={() => {
        setZoom((value) => Math.min(4, value + ZOOM_STEP));
      }}
      onZoomOut={() => {
        setZoom((value) => Math.max(ZOOM_STEP, value - ZOOM_STEP));
      }}
      zoom={zoom}
    />
  );
}

/**
 * Zooms in twice, out once and resets; the readout follows. It ends at 100%.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const zoomIn = canvas.getByRole("button", { name: "Zoom in" });
    await demo.click(zoomIn);
    await demo.click(zoomIn);
    await expect(canvas.getByText("150%")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Zoom out" }));
    await expect(canvas.getByText("125%")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Reset zoom" }));
    await expect(canvas.getByText("100%")).toBeVisible();
  }),
  render: () => <ZoomControls />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
