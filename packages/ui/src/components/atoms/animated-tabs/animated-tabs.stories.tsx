import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { AnimatedTabs } from "./animated-tabs";

const meta = {
  args: {
    tabs: [
      { label: "Overview", value: "overview" },
      { label: "Activity", value: "activity" },
      { label: "Settings", value: "settings" },
    ],
  },
  component: AnimatedTabs,
  decorators: [withWrapper("flex min-h-40 items-center justify-center p-10")],
  title: "Effects/AnimatedTabs",
} satisfies Meta<typeof AnimatedTabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SecondActive: Story = { args: { defaultValue: "activity" } };

/**
 * Moves the pill across the tabs and back. It ends on Settings.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    for (const name of ["Activity", "Settings", "Overview", "Settings"]) {
      const tab = canvas.getByRole("tab", { name });
      await demo.click(tab);
      await expect(tab).toHaveAttribute("aria-selected", "true");
    }
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
