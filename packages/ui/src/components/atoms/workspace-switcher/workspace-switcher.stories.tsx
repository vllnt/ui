import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { WorkspaceSwitcher } from "./workspace-switcher";

const meta = {
  args: {
    defaultValue: "orchestrate",
    workspaces: [
      { description: "Runs and outputs", id: "orchestrate", label: "Orchestrate" },
      { description: "Object neighborhoods", id: "objects", label: "Objects" },
      { description: "Telemetry sweep", id: "signals", label: "Signals" },
    ],
  },
  component: WorkspaceSwitcher,
  title: "Navigation/WorkspaceSwitcher",
} satisfies Meta<typeof WorkspaceSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Switches to Objects, then Signals, then back to Orchestrate. It ends on
 * Orchestrate.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    for (const name of ["Objects", "Signals", "Orchestrate"]) {
      const workspace = canvas.getByRole("radio", { name: new RegExp(`^${name}`) });
      await demo.click(workspace);
      await expect(workspace).toHaveAttribute("aria-checked", "true");
    }
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
