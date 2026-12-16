import type { Meta, StoryObj } from "@storybook/react-vite";

import { ContentCard } from "./progress-card";

const meta = {
  args: {
    badgeLabel: "Beginner",
    description: "Learn the basics of React components, props, and state.",
    href: "#",
    title: "React Fundamentals",
  },
  component: ContentCard,
  title: "Data/ProgressCard",
} satisfies Meta<typeof ContentCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Linked: Story = {
  args: {
    badgeLabel: "Tutorial",
    description: "Learn to pan, zoom, and drag on the canvas.",
    href: "#tutorial",
    title: "Canvas basics",
  },
};
