import type { Meta, StoryObj } from "@storybook/react-vite";

import { ShareDialog } from "./share-dialog";

const meta = {
  args: {
    platforms: [{
        buildUrl: (pageUrl) => `https://example.com/share?url=${encodeURIComponent(pageUrl)}`,
        key: "key",
        label: "Label",
      }],
  },
  component: ShareDialog,
  title: "Utility/ShareDialog",
} satisfies Meta<typeof ShareDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
