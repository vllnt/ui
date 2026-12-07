import type { Meta, StoryObj } from "@storybook/react-vite";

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

export const Default: Story = {};
