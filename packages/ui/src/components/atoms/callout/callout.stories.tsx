import type { Meta, StoryObj } from "@storybook/react-vite";

import { Callout } from "./callout";

const meta = {
  args: {
    children: "Callout",
  },
  component: Callout,
  title: "Content/Callout",
} satisfies Meta<typeof Callout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Neutral: Story = {
  args: {
    children: "Read the release notes before updating.",
    title: "Before you upgrade",
    variant: "neutral",
  },
};

export const CustomContent: Story = {
  args: {
    children: (
      <ul className="mt-2 list-disc space-y-1 pl-4">
        <li>Back up your data.</li>
        <li>Review the release notes.</li>
      </ul>
    ),
    header: <h2 className="text-lg font-semibold">Release checklist</h2>,
    variant: "neutral",
  },
};
