import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { Magnetic } from "./magnetic";

const meta = {
  args: {
    children: "Pull me",
  },
  component: Magnetic,
  decorators: [withWrapper("flex min-h-40 items-center justify-center p-10")],
  title: "Effects/Magnetic",
} satisfies Meta<typeof Magnetic>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    className:
      "rounded-xl border border-border bg-card px-8 py-6 text-card-foreground",
  },
};

export const Strong: Story = {
  args: {
    className:
      "rounded-xl border border-border bg-card px-8 py-6 text-card-foreground",
    strength: 0.8,
  },
};

/**
 * Moves the pointer over the content. With reduced motion (the story gate's
 * setting) it stays put; otherwise it drifts toward the pointer.
 */
export const PointerPull: Story = {
  args: Default.args,
  play: async ({ canvas, userEvent }) => {
    const target = canvas.getByText("Pull me");
    const { left, top, width } = target.getBoundingClientRect();
    await userEvent.pointer({
      coords: { clientX: left + width - 4, clientY: top + 4 },
      target,
    });
    // The transform is written on the next animation frame.
    await new Promise(requestAnimationFrame);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) await expect(target.style.transform).toBe("");
    else await expect(target.style.transform).toMatch(/translate/);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
