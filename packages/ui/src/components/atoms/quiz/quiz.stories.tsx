import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Quiz } from "./quiz";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    options: [
      { correct: true, label: "Paris" },
      { label: "London" },
      { label: "Berlin" },
      { label: "Madrid" },
    ],
    question: "What is the capital of France?",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: Quiz,
  title: "Learning/Quiz",
} satisfies Meta<typeof Quiz>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

/**
 * Picks a wrong answer, checks it, tries again and picks the right one. It
 * ends on the correct result.
 */
export const Demo: Story = {
  args: {
    explanation: "Paris has been the capital of France since 987.",
    hint: "It is also the largest city in the country.",
  },
  parameters: { demo: { durationMs: 9500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "London" }));
    await demo.click(canvas.getByRole("button", { name: "Check Answer" }));
    await expect(canvas.getByText("Not quite right.")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Try Again" }));
    await demo.click(canvas.getByRole("button", { name: "Paris" }));
    await demo.click(canvas.getByRole("button", { name: "Check Answer" }));
    await expect(canvas.getByText("Correct!")).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
