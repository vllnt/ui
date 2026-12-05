import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { NumberInput } from "./number-input";

const meta = {
  args: {
    "aria-label": "Quantity",
    defaultValue: 2,
    min: 0,
    step: 1,
  },
  component: NumberInput,
  title: "Form/NumberInput",
} satisfies Meta<typeof NumberInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Steps the quantity up twice and down once.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const increase = canvas.getByRole("button", { name: "Increase" });
    await demo.click(increase);
    await demo.click(increase);
    await demo.click(canvas.getByRole("button", { name: "Decrease" }));
    await expect(canvas.getByRole("spinbutton", { name: "Quantity" })).toHaveValue(3);
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
