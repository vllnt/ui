import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Exercise } from "./exercise";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    children:
      "Write a function that reverses a string without using the built-in reverse method.",
    difficulty: "medium",
    hint: "Try using a for loop that iterates from the end of the string.",
    title: "Reverse a String",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: Exercise,
  title: "Learning/Exercise",
} satisfies Meta<typeof Exercise>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

/**
 * Asks for the hint, then shows the solution. It ends with both shown.
 */
export const Demo: Story = {
  args: {
    solution: (
      <pre className="rounded bg-muted p-3 text-xs">
        {`function reverse(text) {
  let out = "";
  for (let i = text.length - 1; i >= 0; i--) out += text[i];
  return out;
}`}
      </pre>
    ),
  },
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Need a hint?" }));
    await expect(canvas.getByText(/iterates from the end/)).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Show Solution" }));
    await expect(canvas.getByRole("button", { name: "Hide Solution" })).toBeVisible();
    await expect(canvas.getByText(/function reverse/)).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
