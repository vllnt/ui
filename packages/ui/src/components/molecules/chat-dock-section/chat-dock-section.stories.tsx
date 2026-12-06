import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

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
