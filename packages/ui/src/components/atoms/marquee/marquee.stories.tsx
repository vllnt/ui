import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Marquee } from "./marquee";

const ITEMS = [
  <span className="rounded-md border bg-muted px-3 py-2 text-sm" key="alpha">
    Alpha
  </span>,
  <span className="rounded-md border bg-muted px-3 py-2 text-sm" key="beta">
    Beta
  </span>,
  <span className="rounded-md border bg-muted px-3 py-2 text-sm" key="gamma">
    Gamma
  </span>,
  <span className="rounded-md border bg-muted px-3 py-2 text-sm" key="delta">
    Delta
  </span>,
];

const meta = {
  args: {
    children: ITEMS,
    className: "max-w-xl",
    speed: "normal",
  },
  component: Marquee,
  title: "Utility/Marquee",
} satisfies Meta<typeof Marquee>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Slow: Story = { args: { speed: "slow" } };
export const Fast: Story = { args: { speed: "fast" } };
export const CustomDuration: Story = { args: { duration: 14 } };
export const Reverse: Story = { args: { reverse: true } };

/**
 * Under reduced motion (the story gate's setting) the track does not move and
 * the pause button is not shown. Otherwise the button pauses the scroll and
 * reads "Play", and a second press resumes it.
 */
export const PauseAndPlay: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const track = canvasElement.querySelector<HTMLElement>(
      "[data-marquee-track]",
    );
    await expect(track).not.toBeNull();
    const trackStyle = () => (track ? getComputedStyle(track) : undefined);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await expect(trackStyle()?.animationName).toBe("none");
      await expect(canvas.queryByRole("button")).toBeNull();
      return;
    }
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    await expect(trackStyle()?.animationPlayState).toBe("paused");
    await userEvent.click(canvas.getByRole("button", { name: "Play" }));
    await expect(canvas.getByRole("button", { name: "Pause" })).toHaveFocus();
    await expect(trackStyle()?.animationPlayState).toBe("running");
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
