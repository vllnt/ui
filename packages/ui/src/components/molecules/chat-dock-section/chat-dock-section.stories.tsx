import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ChatDockSection } from "./chat-dock-section";

const meta = {
  component: ChatDockSection,
  args: {
    contextLabel: "Today · overview",
    messages: [
      {
        body: "Three failed runs came in overnight. Start with the invoice retry and the security digest.",
        id: "assistant",
        speaker: "Assistant",
      },
      {
        body: "Queue the approvals first, then review the stale automations after lunch.",
        id: "operator",
        speaker: "Operator",
      },
    ],
    onOpenThread: fn(),
  },
  render: (args) => (
    <div className="w-full max-w-md">
      <ChatDockSection {...args} />
    </div>
  ),
  title: "Layout/ChatDockSection",
} satisfies Meta<typeof ChatDockSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Without `onOpenThread`, no "Open thread" button renders. */
export const WithoutOpenThread: Story = {
  args: { onOpenThread: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
};

/** Tab reaches "Open thread"; Enter and a click each call `onOpenThread`. */
export const OpenThread: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Open thread" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(button);
    await expect(args.onOpenThread).toHaveBeenCalledTimes(2);
  },
  // Its play function moves focus on load: the visual diff would capture it
  // mid-play.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Open thread" }));
    await expect(
      canvas.getByText("The new map is ready for review."),
    ).toBeVisible();
  }),
  render: () => {
    const [open, setOpen] = useState(false);
    const question = {
      body: "How is the field guide coming along?",
      id: "question",
      speaker: "Editor",
    };
    const reply = {
      body: "The new map is ready for review.",
      id: "reply",
      speaker: "Cartographer",
    };
    return (
      <ChatDockSection
        className="w-full max-w-md"
        composerPlaceholder="Reply to the team…"
        contextLabel={open ? "Full thread" : "Latest question"}
        messages={open ? [question, reply] : [question]}
        onOpenThread={open ? undefined : () => setOpen(true)}
        title="Field guide"
      />
    );
  },
  // Opening the thread reveals its reply.
  tags: ["demo", "visual-skip"],
};
