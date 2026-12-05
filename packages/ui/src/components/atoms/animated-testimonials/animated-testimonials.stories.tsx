import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { AnimatedTestimonials } from "./animated-testimonials";

const meta = {
  args: {
    testimonials: [
      { name: "Ada Lovelace", quote: "This shipped our launch in a day.", title: "Engineer" },
      { name: "Grace Hopper", quote: "The motion feels effortless.", title: "Admiral" },
    ],
  },
  component: AnimatedTestimonials,
  title: "Effects/AnimatedTestimonials",
} satisfies Meta<typeof AnimatedTestimonials>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Autoplay: Story = { args: { autoplay: true } };

/**
 * Pages forward through the quotes and wraps around. It ends on the second
 * quote.
 */
export const Demo: Story = {
  args: {
    testimonials: [
      { name: "Ada Lovelace", quote: "This shipped our launch in a day.", title: "Engineer" },
      { name: "Grace Hopper", quote: "The motion feels effortless.", title: "Admiral" },
      { name: "Alan Turing", quote: "Every state is accounted for.", title: "Mathematician" },
    ],
  },
  parameters: { demo: { durationMs: 9000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const next = canvas.getByRole("button", { name: "Next" });
    for (const name of ["Grace Hopper", "Alan Turing", "Ada Lovelace", "Grace Hopper"]) {
      await demo.click(next);
      await expect(await canvas.findByText(new RegExp(`^${name} —`))).toBeVisible();
      await demo.wait(500);
    }
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
