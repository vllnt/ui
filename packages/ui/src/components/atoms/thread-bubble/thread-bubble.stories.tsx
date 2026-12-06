import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { ThreadBubble, type ThreadMessage } from "./thread-bubble";

const noop = (): void => undefined;

const meta = {
  args: {
    messages: [
      {
        author: "Bea",
        authorColor: "#5b8def",
        body: "Why are we routing to fallback right now?",
        id: "1",
        ts: "12s",
      },
      {
        author: "Lior",
        authorColor: "#10b981",
        body: "p95 spike on primary — see graph.",
        id: "2",
        ts: "9s",
      },
      {
        author: "Sam",
        authorColor: "#f59e0b",
        body: "Will keep an eye on it for the next hour.",
        id: "3",
        ts: "now",
      },
    ],
    onResolve: noop,
    title: "research-2025",
  },
  component: ThreadBubble,
  decorators: [withWrapper("bg-muted/30 p-4")],
  title: "Canvas/ThreadBubble",
} satisfies Meta<typeof ThreadBubble>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { messages: [] } };

export const WithFooter: Story = {
  args: {
    footer: (
      <input
        className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs"
        placeholder="Reply…"
      />
    ),
  },
};

export const ReadOnly: Story = { args: { onResolve: undefined } };

/**
 * The Resolve button is the first tab stop; Enter calls `onResolve`, and Tab
 * then moves on to the reply field in the footer.
 */
export const ResolveThread: Story = {
  args: { ...WithFooter.args, onResolve: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const thread = canvas.getByRole("region", { name: "Comment thread" });
    await expect(thread.querySelectorAll("li")).toHaveLength(3);
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Resolve" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onResolve).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    await expect(canvas.getByPlaceholderText("Reply…")).toHaveFocus();
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

function ReplyAndResolve({ messages }: { messages: ThreadMessage[] }) {
  const [thread, setThread] = React.useState(messages);
  const [draft, setDraft] = React.useState("");
  const [resolved, setResolved] = React.useState(false);
  return (
    <div className="flex flex-col gap-2">
      <ThreadBubble
        footer={
          resolved ? null : (
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!draft.trim()) return;
                setThread((current) => [
                  ...current,
                  {
                    author: "You",
                    body: draft,
                    id: `reply-${String(current.length + 1)}`,
                    ts: "now",
                  },
                ]);
                setDraft("");
              }}
            >
              <input
                aria-label="Reply"
                className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs"
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
                placeholder="Reply…"
                value={draft}
              />
              <button
                className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                type="submit"
              >
                Send
              </button>
            </form>
          )
        }
        messages={thread}
        onResolve={
          resolved
            ? undefined
            : () => {
                setResolved(true);
              }
        }
        title="research-2025"
      />
      <p className="text-xs text-muted-foreground" role="status">
        {resolved ? "Thread resolved" : "Thread open"}
      </p>
    </div>
  );
}

/**
 * Types a reply and sends it, so it joins the end of the thread. Resolve then
 * closes the thread: the Resolve button and the reply field go away. It ends
 * on the four messages and "Thread resolved".
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const thread = canvas.getByRole("region", { name: "Comment thread" });
    await expect(within(thread).getAllByRole("listitem")).toHaveLength(3);
    await demo.type(
      canvas.getByRole("textbox", { name: "Reply" }),
      "Rolling back now",
    );
    await demo.click(canvas.getByRole("button", { name: "Send" }));
    const replies = within(thread).getAllByRole("listitem");
    await expect(replies).toHaveLength(4);
    const reply = replies.at(-1);
    if (!reply) throw new Error("No reply in the thread");
    await expect(within(reply).getByText("You")).toBeVisible();
    await expect(within(reply).getByText("Rolling back now")).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Reply" })).toHaveValue(
      "",
    );
    await demo.wait(600);
    await demo.click(canvas.getByRole("button", { name: "Resolve" }));
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Thread resolved",
    );
    await expect(canvas.queryByRole("button", { name: "Resolve" })).toBeNull();
    await expect(canvas.queryByRole("textbox", { name: "Reply" })).toBeNull();
  }),
  render: (args) => <ReplyAndResolve messages={args.messages} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
