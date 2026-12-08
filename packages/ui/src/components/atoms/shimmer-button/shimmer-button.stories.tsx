import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, mocked } from "storybook/test";

import { playWithMotionPreferences } from "../../../../.storybook/motion-play";

import { ShimmerButton } from "./shimmer-button";

const meta = {
  args: {
    children: "Get started",
  },
  component: ShimmerButton,
  title: "Effects/ShimmerButton",
} satisfies Meta<typeof ShimmerButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Slow: Story = { args: { shimmerDuration: 4 } };

/**
 * The button takes focus from Tab, and Enter, Space and a click each call
 * `onClick` once. The sheen stays parked under reduced motion.
 */
export const Activate: Story = {
  args: { onClick: fn() },
  parameters: { storyGate: { motion: "both" } },
  play: playWithMotionPreferences(async ({ args, canvas, userEvent }) => {
    if (args.onClick) mocked(args.onClick).mockClear();
    const button = canvas.getByRole("button", { name: "Get started" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(3);
    const sheen = button.querySelector<HTMLElement>('[aria-hidden="true"] > span');
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(sheen ? getComputedStyle(sheen).animationName : "").toBe(
      reduced ? "none" : "shimmer",
    );
  }),
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
