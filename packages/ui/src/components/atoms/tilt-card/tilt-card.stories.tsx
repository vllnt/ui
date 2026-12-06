import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { TiltCard } from "./tilt-card";

const meta = {
  component: TiltCard,
  decorators: [withWrapper("flex min-h-64 items-center justify-center p-10")],
  title: "Effects/TiltCard",
} satisfies Meta<typeof TiltCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: "Hover to tilt",
    className:
      "flex h-40 w-64 items-center justify-center rounded-xl border bg-card text-card-foreground shadow-sm",
  },
};

/**
 * Moves the pointer over the card. With reduced motion (the story gate's
 * setting) the card stays flat; otherwise it tilts toward the pointer.
 */
export const PointerTilt: Story = {
  args: Default.args,
  play: async ({ canvas, userEvent }) => {
    const card = canvas.getByText("Hover to tilt");
    const { height, left, top } = card.getBoundingClientRect();
    await userEvent.pointer({
      coords: { clientX: left + 8, clientY: top + height / 2 },
      target: card,
    });
    // The transform is written on the next animation frame.
    await new Promise(requestAnimationFrame);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) await expect(card.style.transform).toBe("");
    else await expect(card.style.transform).toMatch(/rotateY\(-/);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
