import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { PresenceStack } from "./presence-stack";

const noop = (): void => undefined;

const meta = {
  args: {
    max: 4,
    onOverflowActivate: noop,
    users: [
      { color: "#5b8def", id: "1", initial: "B", name: "Bea" },
      { color: "#10b981", id: "2", initial: "L", name: "Lior", status: "away" },
      { color: "#f59e0b", id: "3", initial: "S", name: "Sam", status: "idle" },
      { color: "#a855f7", id: "4", initial: "M", name: "Mira" },
      {
        color: "#ef4444",
        id: "5",
        initial: "R",
        name: "Rae",
        status: "offline",
      },
      { color: "#0ea5e9", id: "6", initial: "K", name: "Kim" },
    ],
  },
  component: PresenceStack,
  decorators: [withWrapper("bg-muted/30 p-4")],
  title: "Canvas/PresenceStack",
} satisfies Meta<typeof PresenceStack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Solo: Story = {
  args: {
    users: [{ color: "#5b8def", id: "1", initial: "B", name: "Bea" }],
  },
};

export const NoOverflow: Story = {
  args: { max: 10, onOverflowActivate: undefined },
};

export const AllAway: Story = {
  args: {
    users: [
      { color: "#5b8def", id: "1", initial: "B", name: "Bea", status: "away" },
      { color: "#10b981", id: "2", initial: "L", name: "Lior", status: "idle" },
      {
        color: "#f59e0b",
        id: "3",
        initial: "S",
        name: "Sam",
        status: "offline",
      },
    ],
  },
};

/**
 * With `max={4}` and six users, two collapse into a "+2" button named
 * "2 more". Tab reaches it and Enter calls `onOverflowActivate`; the avatars
 * are not tab stops.
 */
export const OpenOverflow: Story = {
  args: { onOverflowActivate: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const group = canvas.getByRole("group", { name: "Live presence" });
    await expect(
      group.querySelectorAll("[data-presence-stack-user]"),
    ).toHaveLength(4);
    const overflow = canvas.getByRole("button", { name: "2 more" });
    await expect(overflow).toHaveTextContent("+2");
    await userEvent.tab();
    await expect(overflow).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onOverflowActivate).toHaveBeenCalledTimes(1);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
