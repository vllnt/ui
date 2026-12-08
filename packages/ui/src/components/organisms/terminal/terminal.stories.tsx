import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Terminal } from "./terminal";

const meta = {
  args: {
    lines: [
      {
        content: "Run the command",
        type: "comment",
      },
      {
        content: "content",
        type: "command",
      },
    ],
  },
  component: Terminal,
  title: "Content/Terminal",
} satisfies Meta<typeof Terminal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    // The gate audits the rendered comment with axe in both themes.
    await expect(canvas.getByText("# Run the command")).toBeVisible();
  },
};
