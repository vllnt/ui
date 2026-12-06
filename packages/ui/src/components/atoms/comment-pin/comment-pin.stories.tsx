import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";
import { ThreadBubble } from "../thread-bubble/thread-bubble";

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

const THREAD = [
  {
    author: "Bea",
    authorColor: "#5b8def",
    body: "Is this the right copy?",
    id: "1",
    ts: "2m",
  },
  {
    author: "Lior",
    authorColor: "#10b981",
    body: "Shorten the second line.",
    id: "2",
    ts: "1m",
  },
  {
    author: "Sam",
    authorColor: "#f59e0b",
    body: "Done, take a look.",
    id: "3",
    ts: "now",
  },
];

function PinWithThread() {
  const [open, setOpen] = React.useState(false);
  const [unread, setUnread] = React.useState(THREAD.length);
  const [state, setState] = React.useState<"open" | "resolved">("open");
  return (
    <>
      <CommentPin
        authorInitial="B"
        color="#5b8def"
        onActivate={() => {
          setOpen((wasOpen) => !wasOpen);
          setUnread(0);
        }}
        state={state}
        unread={unread}
        x={28}
        y={28}
      />
      {open ? (
        <ThreadBubble
          className="absolute left-12 top-4 w-48"
          messages={THREAD}
          onResolve={() => {
            setState("resolved");
            setOpen(false);
          }}
          title="Hero copy"
        />
      ) : null}
    </>
  );
}

/**
 * Presses a pin with three unread replies: its thread opens beside it and the
 * unread count clears. Resolve then closes the thread and the pin turns to
 * its resolved look. It ends on the resolved pin.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const pin = canvas.getByRole("button", { name: "Comment, 3 unread" });
    const root = canvasElement.querySelector("[data-comment-pin]");
    await expect(root).toHaveAttribute("data-comment-pin-state", "open");
    await demo.click(pin);
    const thread = canvas.getByRole("region", { name: "Comment thread" });
    await expect(within(thread).getAllByRole("listitem")).toHaveLength(3);
    await expect(pin).toHaveAccessibleName("Comment");
    await demo.wait(900);
    await demo.click(within(thread).getByRole("button", { name: "Resolve" }));
    await waitFor(() =>
      expect(
        canvas.queryByRole("region", { name: "Comment thread" }),
      ).toBeNull(),
    );
    await expect(root).toHaveAttribute("data-comment-pin-state", "resolved");
  }),
  render: () => <PinWithThread />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
