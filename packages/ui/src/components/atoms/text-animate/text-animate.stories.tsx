import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { TextAnimate } from "./text-animate";

const meta = {
  args: {
    children: "Welcome aboard the platform",
  },
  component: TextAnimate,
  decorators: [withWrapper("bg-background p-8 text-3xl font-semibold text-foreground")],
  title: "Effects/TextAnimate",
} satisfies Meta<typeof TextAnimate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SlideUp: Story = { args: { animation: "slide-up" } };
export const Blur: Story = { args: { animation: "blur" } };
export const ByCharacter: Story = { args: { by: "character", delay: 30 } };

/** The content reveals as it enters the viewport and starts visible with reduced motion. */
export const AnimateOnScroll: Story = {
  args: { ...Blur.args },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas }) => {
    const content = canvas.getByText("Welcome", { exact: true });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      await expect(content.getBoundingClientRect().top).toBeGreaterThanOrEqual(window.innerHeight);
      await waitFor(() => expect(getComputedStyle(content).opacity).toBe(reduced ? "1" : "0"));
      content.scrollIntoView({ behavior: "instant", block: "center" });
      await waitFor(() => expect(getComputedStyle(content).opacity).toBe("1"));
    } finally {
      window.scrollTo({ behavior: "instant", top: 0 });
    }
  },
  render: (args) => (
    <>
      <div aria-hidden="true" className="min-h-screen" />
      <TextAnimate {...args} />
    </>
  ),
  tags: ["visual-skip"],
};
