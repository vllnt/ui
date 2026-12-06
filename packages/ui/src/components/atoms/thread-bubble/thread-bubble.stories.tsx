import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { ThreadBubble } from "./thread-bubble";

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
