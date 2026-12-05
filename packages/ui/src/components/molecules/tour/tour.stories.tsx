import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Tour } from "./tour";

const meta = {
  args: {
    steps: [
      {
        badge: "Start here",
        description: "The overview introduces goals, key vocabulary, and the pacing for the lesson.",
        id: "overview",
        title: "Overview",
      },
      {
        description: "Worked examples walk through a complete solution with annotations and checkpoints.",
        hint: "Pair this step with the stepper or checklist components for a fuller guided flow.",
        id: "examples",
        title: "Examples",
      },
      {
        badge: "Wrap up",
        description: "End with a quick self-check and a reflection prompt so learners can consolidate the takeaway.",
        id: "wrap-up",
        title: "Wrap up",
      },
    ],
  },
  component: Tour,
  title: "Learning/Tour",
} satisfies Meta<typeof Tour>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Steps through the tour with Next, jumps back to the overview with a dot
 * and goes to the last step. It ends on the last step, showing Finish.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 8000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Next" }));
    await expect(canvas.getByRole("button", { name: "Go to Examples" })).toHaveAttribute(
      "aria-current",
      "step",
    );
    await demo.click(canvas.getByRole("button", { name: "Next" }));
    await expect(canvas.getByRole("button", { name: "Finish" })).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Go to Overview" }));
    await expect(canvas.getByRole("button", { name: "Previous" })).toBeDisabled();
    await demo.click(canvas.getByRole("button", { name: "Go to Wrap up" }));
    await expect(canvas.getByRole("button", { name: "Go to Wrap up" })).toHaveAttribute(
      "aria-current",
      "step",
    );
    await expect(canvas.getByRole("button", { name: "Finish" })).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
