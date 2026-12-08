import type { Meta, StoryObj } from "@storybook/react-vite";

import { SidebarProvider } from "./sidebar-provider";

const meta = {
  args: { children: null },
  component: SidebarProvider,
  title: "Navigation/SidebarProvider",
} satisfies Meta<typeof SidebarProvider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
