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
  parameters: { demo: { durationMs: 4500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const [, second, , , fifth] = canvas.getAllByRole("radio");
    if (!second || !fifth) throw new Error("Expected five stars");
    await demo.click(second);
    await expect(canvas.getByText("2/5")).toBeVisible();
    await demo.click(fifth);
    await expect(canvas.getByText("5/5")).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
