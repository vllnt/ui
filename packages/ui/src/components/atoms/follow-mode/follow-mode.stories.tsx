import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { FollowMode } from "./follow-mode";

const noop = (): void => undefined;

const meta = {
  args: {
    children: (
      <div className="flex h-full w-full items-center justify-center bg-muted/20 text-sm text-muted-foreground">
        Followed canvas content
      </div>
    ),
    color: "blue",
    name: "Sam",
    onStop: noop,
  },
  component: FollowMode,
  decorators: [withWrapper(undefined, { height: 280, width: 480 })],
  title: "Canvas/FollowMode",
} satisfies Meta<typeof FollowMode>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Emerald: Story = { args: { color: "emerald", name: "Wei" } };
export const NoStop: Story = { args: { onStop: undefined } };

/**
 * The chip names the followed participant, and its Stop button calls
 * `onStop` from the keyboard (Space) and from a click.
 */
export const StopFollowing: Story = {
  args: { onStop: fn() },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText("Following Sam")).toBeVisible();
    const stop = canvas.getByRole("button", { name: "Stop" });
    await userEvent.tab();
    await expect(stop).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onStop).toHaveBeenCalledTimes(1);
    await userEvent.click(stop);
    await expect(args.onStop).toHaveBeenCalledTimes(2);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
