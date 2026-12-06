import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Reasoning } from "./reasoning";

const meta = {
  args: {
    duration: 4,
    steps: [
      "Parse the user request and identify the goal.",
      "Check the cache for a recent matching answer.",
      "Compose the final response from the retrieved context.",
    ],
  },
  component: Reasoning,
  title: "AI/Reasoning",
} satisfies Meta<typeof Reasoning>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Streaming: Story = {
  args: {
    isStreaming: true,
    steps: ["Parse the user request and identify the goal."],
  },
};

export const FreeForm: Story = {
  args: {
    children:
      "I weighed two approaches and chose the simpler one because it avoids an extra dependency.",
    steps: undefined,
  },
};

/**
 * Opens the reasoning steps, folds them and opens them again. It ends with
 * the steps shown.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const trigger = canvas.getByRole("button", { name: /Reasoned for 4s/ });
    await demo.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByText(/Check the cache/)).toBeVisible();
    await demo.wait(900);
    await demo.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await demo.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
