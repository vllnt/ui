// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { Plus } from "lucide-react";

import { FloatingActionButton } from "./floating-action-button";

const meta = {
  args: {
    "aria-label": "Create item",
    children: <Plus aria-hidden="true" className="size-5" />,
    onClick: () => {},
  },
  component: FloatingActionButton,
  title: "Utility/FloatingActionButton",
} satisfies Meta<typeof FloatingActionButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Both a tap and Space activate the floating action. */
export const Activate: Story = {
  args: { onClick: fn() },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Create item" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
  tags: ["visual-skip"],
};
