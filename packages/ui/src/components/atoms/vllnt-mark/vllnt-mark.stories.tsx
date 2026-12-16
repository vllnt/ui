import type { Meta, StoryObj } from "@storybook/react-vite";

import { withWrapper } from "../../../../.storybook/decorators";
import { VllntMark } from "./vllnt-mark";

const meta = {
  args: {
    size: 24,
  },
  component: VllntMark,
  decorators: [withWrapper("text-foreground")],
  parameters: {
    docs: {
      description: {
        component:
          "The V mark of the vllnt brand. It draws in the text colour, so it follows the theme. Switch the theme in the toolbar to see it on light and dark.",
      },
    },
  },
  title: "Core/VllntMark",
} satisfies Meta<typeof VllntMark>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-end gap-6">
      <VllntMark size={20} />
      <VllntMark size={24} />
      <VllntMark size={32} />
    </div>
  ),
};

export const OnDark: Story = {
  decorators: [withWrapper("dark bg-background p-6 text-foreground")],
  render: () => (
    <div className="flex items-end gap-6">
      <VllntMark size={20} />
      <VllntMark size={24} />
      <VllntMark size={32} />
    </div>
  ),
};

export const WithTitle: Story = {
  args: {
    title: "vllnt",
  },
};

export const LockupOss: Story = {
  render: () => (
    <a
      aria-label="vllnt oss"
      className="inline-flex items-center gap-2 text-sm font-medium"
      href="/"
    >
      <VllntMark />
      <span>oss</span>
    </a>
  ),
};
