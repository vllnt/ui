import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Checklist, createChecklistStorageValue } from "./checklist";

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

const TICKED_PERSIST_KEY = "story-ticked";

/**
 * One item ticked, one not, both with a description. The ticked row fades,
 * and its description stays readable (WCAG AA contrast).
 */
export const Ticked: Story = {
  args: {
    items: [
      {
        description: "Lint, unit and visual checks are green.",
        id: "ci",
        label: "CI passes",
      },
      {
        description: "List what changed for consumers.",
        id: "notes",
        label: "Write release notes",
      },
    ],
    persistKey: TICKED_PERSIST_KEY,
    title: "Release checklist",
  },
  beforeEach: () => {
    const storageKey = `checklist:${TICKED_PERSIST_KEY}`;
    localStorage.setItem(storageKey, createChecklistStorageValue(["ci"]));
    return () => {
      localStorage.removeItem(storageKey);
    };
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("checkbox", { checked: true, name: /CI passes/ }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("checkbox", { checked: false, name: /Write release notes/ }),
    ).toBeVisible();
  },
};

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
      await demo.click(canvas.getByRole("checkbox", { name: label }));
      await expect(canvas.getByText(`${index + 1}/4 (${(index + 1) * 25}%)`)).toBeVisible();
    }
    await expect(canvas.getByText("All items completed!")).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
