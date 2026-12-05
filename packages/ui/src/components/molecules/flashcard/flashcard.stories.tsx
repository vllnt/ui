import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Flashcard } from "./flashcard";

const meta = {
  args: {
    answer: "A noun names a person, place, thing, or idea.",
    category: "Grammar",
    hint: "Think about the job a word does in a sentence.",
    question: "What is a noun?",
    title: "Parts of speech",
  },
  component: Flashcard,
  title: "Learning/Flashcard",
} satisfies Meta<typeof Flashcard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Reveals the answer, flips back to the prompt and reveals it again. It
 * ends on the answer side.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Reveal answer" }));
    await expect(canvas.getByText("A noun names a person, place, thing, or idea.")).toBeVisible();
    await demo.wait(900);
    await demo.click(canvas.getByRole("button", { name: "Flip" }));
    await expect(canvas.getByText("What is a noun?")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: "Reveal answer" }));
    await expect(canvas.getByRole("button", { name: "Show prompt" })).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
