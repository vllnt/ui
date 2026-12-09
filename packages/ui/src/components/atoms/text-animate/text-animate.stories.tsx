import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { withWrapper } from "../../../../.storybook/decorators";
import { playWithMotionPreferences } from "../../../../.storybook/motion-play";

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
  parameters: { storyGate: { motion: "both" } },
  play: playWithMotionPreferences(async ({ args, canvas }) => {
    const text = args.children.trim().split(/\s+/);
    const words = text.map((word) => canvas.getByText(word, { exact: true }));
    const first = words[0]!;
    const opacities = () => words.map((word) => getComputedStyle(word).opacity);
    const visible = text.map(() => "1");
    await expect(first.getBoundingClientRect().top).toBeGreaterThanOrEqual(window.innerHeight);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const animationTimes = words.map((word) => {
        const { animationDelay, animationDuration } = getComputedStyle(word);
        return Number.parseFloat(animationDelay) + Number.parseFloat(animationDuration);
      });
      // Computed animation times are in seconds. Chromium samples opacity on a frame.
      await expect(Math.max(...animationTimes)).toBeLessThan(0.001);
      await waitFor(() => expect(opacities()).toEqual(visible));
      return;
    }

    try {
      await waitFor(() => expect(opacities()).toEqual(text.map(() => "0")));
      first.scrollIntoView({ behavior: "instant", block: "center" });
      await waitFor(() => expect(opacities()).toEqual(visible));
    } finally {
      window.scrollTo({ behavior: "instant", top: 0 });
    }
  }),
  render: (args) => (
    <>
      <div aria-hidden="true" className="min-h-screen" />
      <TextAnimate {...args} />
    </>
  ),
  tags: ["visual-skip"],
};

function TitlePreview() {
  const [shown, setShown] = useState(false);
  return (
    <div className="grid gap-4">
      <button
        className="w-fit rounded-md border px-3 py-2 text-sm"
        onClick={() => setShown(true)}
        type="button"
      >
        Reveal title
      </button>
      {shown && <TextAnimate animation="slide-up">Morning edition</TextAnimate>}
    </div>
  );
}

export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Reveal title" }));
    const lastWord = canvas.getByText("edition", { exact: true });
    await waitFor(() => expect(getComputedStyle(lastWord).opacity).toBe("1"));
    await expect(lastWord).toBeVisible();
  }),
  render: () => <TitlePreview />,
  tags: ["demo", "visual-skip"],
};
