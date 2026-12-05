import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Slider } from "./slider";

const meta = {
  args: {
    "aria-label": "Volume",
    defaultValue: [40],
    max: 100,
    step: 1,
  },
  component: Slider,
  title: "Core/Slider",
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Each part takes its own classes, and every thumb its own props. */
export const PartClasses: Story = {
  args: {
    className: "h-6",
    rangeClassName: "bg-success",
    thumbClassName: "size-6 border-4 border-success",
    thumbProps: { "aria-label": "Music volume" },
    trackClassName: "h-2.5 rounded-sm bg-muted",
  },
};

/** Drags the volume from 40 up to 75, then down to 30. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const track = canvasElement.querySelector('[data-slot="slider-track"]');
    if (!track) throw new Error("No slider track");
    const slider = canvas.getByRole("slider", { name: "Volume" });
    await demo.drag({ element: track, x: 0.4 }, { element: track, x: 0.75 });
    await expect(slider).toHaveAttribute("aria-valuenow", "75");
    await demo.drag({ element: track, x: 0.75 }, { element: track, x: 0.3 });
    await expect(slider).toHaveAttribute("aria-valuenow", "30");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
