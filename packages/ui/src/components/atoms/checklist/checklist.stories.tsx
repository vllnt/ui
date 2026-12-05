import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Checklist } from "./checklist";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    items: [{
        id: "1",
        label: "Label",
      }],
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: Checklist,
  title: "Learning/Checklist",
} satisfies Meta<typeof Checklist>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

/**
 * Ticks off a release checklist one item at a time. It ends complete, with
 * the progress bar full.
 */
export const Demo: Story = {
  args: {
    items: [
      { id: "ci", label: "CI passes" },
      { id: "notes", label: "Write release notes" },
      { id: "review", label: "Get review sign-off" },
      { id: "tag", label: "Tag the release" },
    ],
    title: "Release checklist",
  },
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const labels = ["CI passes", "Write release notes", "Get review sign-off", "Tag the release"];
    for (const [index, label] of labels.entries()) {
      await demo.click(canvas.getByRole("button", { name: label }));
      await expect(canvas.getByText(`${index + 1}/4 (${(index + 1) * 25}%)`)).toBeVisible();
    }
    await expect(canvas.getByText("All items completed!")).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
