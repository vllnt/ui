import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ExpandableCards } from "./expandable-cards";

const meta = {
  args: {
    cards: [
      {
        content: "Detailed body revealed on expand.",
        description: "Click to expand",
        id: "one",
        title: "Getting started",
      },
      {
        content: "Another panel of content.",
        id: "two",
        title: "Advanced usage",
      },
    ],
  },
  component: ExpandableCards,
  title: "Effects/ExpandableCards",
} satisfies Meta<typeof ExpandableCards>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Expands one card, then another, which folds the first. It ends with
 * "Theming" expanded.
 */
export const Demo: Story = {
  args: {
    cards: [
      {
        content: "Install the package and import the styles once.",
        description: "Five minutes to a first screen",
        id: "start",
        title: "Getting started",
      },
      {
        content: "Pick a preset or set your own colour, radius and font tokens.",
        description: "Make it yours",
        id: "theming",
        title: "Theming",
      },
      {
        content: "Every component ships keyboard support and visible focus.",
        description: "Built in, not bolted on",
        id: "a11y",
        title: "Accessibility",
      },
    ],
    className: "w-[28rem]",
  },
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const start = canvas.getByRole("button", { name: /Getting started/ });
    const theming = canvas.getByRole("button", { name: /Theming/ });
    await demo.click(start);
    await expect(start).toHaveAttribute("aria-expanded", "true");
    await demo.click(theming);
    await expect(theming).toHaveAttribute("aria-expanded", "true");
    await expect(start).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.getByText(/Pick a preset/)).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
