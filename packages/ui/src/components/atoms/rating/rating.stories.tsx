import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Rating } from "./rating";

const meta = {
  args: {
    defaultValue: 4,
    label: "Lesson quality",
    showValue: true,
  },
  component: Rating,
  title: "Learning/Rating",
} satisfies Meta<typeof Rating>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ReadOnly: Story = { args: { readOnly: true, value: 5 } };

/** Rates two stars, then five. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const stars = canvas.getAllByRole("radio");
    await demo.click(stars[1]);
    await expect(canvas.getByText("2/5")).toBeVisible();
    await demo.click(stars[4]);
    await expect(canvas.getByText("5/5")).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
