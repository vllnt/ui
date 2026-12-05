import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { CardFlip } from "./card-flip";

const meta = {
  args: {
    back: (
      <div className="flex h-full items-center justify-center rounded-xl border bg-primary p-6 text-primary-foreground">
        Back
      </div>
    ),
    front: (
      <div className="flex h-full items-center justify-center rounded-xl border bg-card p-6 text-card-foreground">
        Front
      </div>
    ),
  },
  component: CardFlip,
  decorators: [withWrapper("w-64 p-12")],
  title: "Effects/CardFlip",
} satisfies Meta<typeof CardFlip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ClickToFlip: Story = { args: { flipOnHover: false } };

/**
 * Flips the card to its back and over again, then once more. It ends on the
 * back face.
 */
export const Demo: Story = {
  args: {
    back: (
      <div className="flex h-full flex-col items-center justify-center gap-1 rounded-xl border bg-primary p-6 text-center text-primary-foreground">
        <span className="text-2xl font-semibold tabular-nums">98.4%</span>
        <span className="text-sm">Uptime, last 30 days</span>
      </div>
    ),
    flipOnHover: false,
    front: (
      <div className="flex h-full flex-col items-center justify-center gap-1 rounded-xl border bg-card p-6 text-center text-card-foreground">
        <span className="text-lg font-semibold">Service health</span>
        <span className="text-sm text-muted-foreground">Click to flip</span>
      </div>
    ),
  },
  parameters: { demo: { durationMs: 7500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const card = canvas.getByRole("button", { name: /Service health/ });
    const inner = card.firstElementChild;
    await demo.click(card);
    await expect(inner).toHaveClass("[transform:rotateY(180deg)]");
    await demo.wait(900);
    await demo.click(card);
    await expect(inner).not.toHaveClass("[transform:rotateY(180deg)]");
    await demo.wait(900);
    await demo.click(card);
    await expect(inner).toHaveClass("[transform:rotateY(180deg)]");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
