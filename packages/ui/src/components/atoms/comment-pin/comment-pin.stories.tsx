import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { CommentPin } from "./comment-pin";

const noop = (): void => undefined;

const meta = {
  args: {
    authorInitial: "B",
    color: "#5b8def",
    onActivate: noop,
    unread: 3,
    x: 120,
    y: 100,
  },
  component: CommentPin,
  decorators: [
    withWrapper("relative bg-muted/30", { height: 220, width: 240 }),
  ],
  title: "Canvas/CommentPin",
} satisfies Meta<typeof CommentPin>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Resolved: Story = {
  args: { state: "resolved", unread: undefined },
};
export const NoUnread: Story = { args: { unread: undefined } };
export const NonInteractive: Story = { args: { onActivate: undefined } };

/**
 * With `onActivate` the pin is a button named after the thread and its unread
 * count. Tab reaches it, and Enter and a click each call `onActivate` once.
 */
export const Activate: Story = {
  args: { onActivate: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const pin = canvas.getByRole("button", { name: "Comment, 3 unread" });
    await userEvent.tab();
    await expect(pin).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onActivate).toHaveBeenCalledTimes(1);
    await userEvent.click(pin);
    await expect(args.onActivate).toHaveBeenCalledTimes(2);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
