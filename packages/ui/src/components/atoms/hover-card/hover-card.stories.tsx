// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "./hover-card";

const meta = {
  args: {
    children: (
      <>
        <HoverCardTrigger
          className="text-sm font-medium underline underline-offset-4"
          href="https://github.com/vllnt"
        >
          @vllnt
        </HoverCardTrigger>
        <HoverCardContent className="w-72">
          <p className="text-sm font-semibold">vllnt</p>
          <p className="text-sm">
            Accessible React components built on ui-sdk behaviors.
          </p>
        </HoverCardContent>
      </>
    ),
    openDelay: 200,
  },
  component: HoverCard,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/HoverCard",
} satisfies Meta<typeof HoverCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Rests the pointer on the link until its card shows.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.hover(canvas.getByRole("link", { name: "@vllnt" }));
    const card = await page.findByText(
      "Accessible React components built on ui-sdk behaviors.",
      {},
      { timeout: 3000 },
    );
    await demo.wait(1200);
    await waitFor(() => expect(card).toBeVisible());
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
