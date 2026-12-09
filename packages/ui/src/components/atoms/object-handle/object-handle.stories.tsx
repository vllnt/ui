import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import { ObjectHandle } from "./object-handle";

const meta = {
  component: ObjectHandle,
  args: {
    hint: "⌘ drag",
    label: "Reposition",
  },
  title: "Canvas/ObjectHandle",
} satisfies Meta<typeof ObjectHandle>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};

export const Activate: Story = {
  args: { onClick: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const handle = canvas.getByRole("button", { name: /Reposition/ });

    await pressStoryKey(userEvent, "Tab");
    await pressStoryKey(userEvent, "Enter");
    await expect(args.onClick).toHaveBeenCalledTimes(1);

    await userEvent.click(handle);
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
  // The play moves focus and the pointer while Visual Diff would capture it.
  tags: ["visual-skip"],
};
