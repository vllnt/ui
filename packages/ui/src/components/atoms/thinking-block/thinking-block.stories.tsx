import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ThinkingBlock } from "./thinking-block";

const meta = {
  component: ThinkingBlock,
  title: "Learning/ThinkingBlock",
} satisfies Meta<typeof ThinkingBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

// `thinking` is required. Empty text keeps the story's existing visual baseline.
export const Default: Story = { args: { thinking: "" } };

/**
 * Opens the model's thinking, folds it and opens it again. It ends with the
 * thinking shown.
 */
export const Demo: Story = {
  args: {
    thinking:
      "The user wants a shorter build. The slow step is the type check, which runs twice. Run it once and share the result.",
  },
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Thinking" });
    await demo.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByText(/The slow step is the type check/)).toBeVisible();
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
