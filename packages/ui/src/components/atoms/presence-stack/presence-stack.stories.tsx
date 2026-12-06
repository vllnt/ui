import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay, entered } from "../../../../.storybook/demo";
import { Popover, PopoverAnchor, PopoverContent } from "../popover/popover";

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

function StackWithOverflowList(
  props: Omit<React.ComponentProps<typeof PresenceStack>, "onOverflowActivate">,
) {
  const [open, setOpen] = React.useState(false);
  const max = props.max ?? props.users.length;
  const hidden = props.users.slice(max);
  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverAnchor className="inline-flex">
        <PresenceStack
          {...props}
          onOverflowActivate={() => {
            setOpen(true);
          }}
        />
      </PopoverAnchor>
      <PopoverContent aria-labelledby="presence-demo-title" className="w-48">
        <p className="text-sm font-semibold" id="presence-demo-title">
          Also here
        </p>
        <ul aria-label="Hidden people" className="mt-2 space-y-1 text-sm">
          {hidden.map((user) => (
            <li key={user.id}>
              {user.name}
              {user.status ? ` · ${user.status}` : ""}
            </li>
          ))}
        </ul>
        <button
          className="mt-3 rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => {
            setOpen(false);
          }}
          type="button"
        >
          Close
        </button>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Six people are here, four show. Pressing "+2" lists the other two in a
 * popover (story-side wiring through `onOverflowActivate`), and Close hides
 * it again. It ends with the popover closed and the stack shown.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const group = canvas.getByRole("group", { name: "Live presence" });
    await expect(
      group.querySelectorAll("[data-presence-stack-user]"),
    ).toHaveLength(4);
    await demo.click(canvas.getByRole("button", { name: "2 more" }));
    const popover = await entered(
      await page.findByRole("dialog", { name: "Also here" }),
    );
    await expect(
      within(popover)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Rae · offline", "Kim"]);
    await demo.wait(900);
    await demo.click(within(popover).getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(page.queryByRole("dialog", { name: "Also here" })).toBeNull(),
    );
    await expect(canvas.getByRole("button", { name: "2 more" })).toBeVisible();
  }),
  render: (args) => <StackWithOverflowList max={args.max} users={args.users} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
