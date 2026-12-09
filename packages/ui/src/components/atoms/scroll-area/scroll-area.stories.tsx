import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { isStoryGate } from "../../../../.storybook/motion-play";
import type {} from "../../../../.storybook/vitest-gate-commands";

import { ScrollArea } from "./scroll-area";

const meta = {
  args: {
    children: "ScrollArea",
  },
  component: ScrollArea,
  title: "Utility/ScrollArea",
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The overflowing viewport takes focus and End scrolls it to the bottom. */
export const ScrollWithKeyboard: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const viewport = canvas.getByRole("region", { name: "Scrollable content" });
    // The SDK measures overflow on resize. Wait for the viewport to join
    // the tab order before sending the keystroke.
    await waitFor(() => expect(viewport).toHaveAttribute("tabindex", "0"));
    await userEvent.tab();
    await expect(viewport).toHaveFocus();
    await expect(viewport.scrollTop).toBe(0);

    const maxScroll = viewport.scrollHeight - viewport.clientHeight;
    await expect(maxScroll).toBeGreaterThan(0);
    if (isStoryGate()) {
      const { commands } = await import("vitest/browser");
      await commands.gatePress("End");
    } else {
      viewport.scrollTo({ top: maxScroll });
    }
    await waitFor(() => expect(viewport.scrollTop).toBe(maxScroll));
  },
  render: ({ children, ...args }) => (
    <ScrollArea {...args} aria-label="Scrollable content" className="h-48">
      <div className="min-h-96">{children}</div>
      <p>End of the scroll area</p>
    </ScrollArea>
  ),
  tags: ["visual-skip"],
};
