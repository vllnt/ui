import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { playWithMotionPreferences } from "../../../../.storybook/motion-play";

import { BlurReveal } from "./blur-reveal";

const meta = {
  args: {
    children: "I sharpen into view",
  },
  component: BlurReveal,
  decorators: [withWrapper("p-12")],
  title: "Effects/BlurReveal",
} satisfies Meta<typeof BlurReveal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Delayed: Story = { args: { delay: 300 } };

/** The content reveals as it enters the viewport and starts visible with reduced motion. */
export const RevealOnScroll: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  parameters: { storyGate: { motion: "both" } },
  play: playWithMotionPreferences(async ({ canvas }) => {
    const content = canvas.getByText("I sharpen into view", { exact: true });
    await expect(content.getBoundingClientRect().top).toBeGreaterThanOrEqual(window.innerHeight);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await expect(getComputedStyle(content).opacity).toBe("1");
      return;
    }

    try {
      await waitFor(() => expect(getComputedStyle(content).opacity).toBe("0"));
      content.scrollIntoView({ behavior: "instant", block: "center" });
      await waitFor(() => expect(getComputedStyle(content).opacity).toBe("1"));
    } finally {
      window.scrollTo({ behavior: "instant", top: 0 });
    }
  }),
  render: (args) => (
    <>
      <div aria-hidden="true" className="min-h-screen" />
      <BlurReveal {...args} />
    </>
  ),
  tags: ["visual-skip"],
};
