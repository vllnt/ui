import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { withWrapper } from "../../../../.storybook/decorators";
import { playWithMotionPreferences } from "../../../../.storybook/motion-play";

import { Button } from "../button/button";

import { RevealText } from "./reveal-text";

const meta = {
  args: {
    children: "Reveal headline",
  },
  component: RevealText,
  decorators: [withWrapper("bg-background p-8 text-3xl font-semibold text-foreground")],
  title: "Effects/RevealText",
} satisfies Meta<typeof RevealText>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FromLeft: Story = { args: { direction: "left" } };
export const Delayed: Story = { args: { delay: 300 } };

/** The content reveals as it enters the viewport and starts visible with reduced motion. */
export const RevealOnScroll: Story = {
  args: { ...FromLeft.args },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  parameters: { storyGate: { motion: "both" } },
  play: playWithMotionPreferences(async ({ canvas }) => {
    const content = canvas.getByText("Reveal headline", { exact: true });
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
      <RevealText {...args} />
    </>
  ),
  tags: ["visual-skip"],
};

function HeadlinePreview() {
  const [shown, setShown] = useState(false);
  return (
    <div className="grid gap-4">
      <Button className="w-fit" onClick={() => setShown(true)} variant="outline">
        Reveal headline
      </Button>
      {shown && <RevealText direction="left">A new chapter</RevealText>}
    </div>
  );
}

export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Reveal headline" }));
    const headline = canvas.getByText("A new chapter");
    await waitFor(() => expect(getComputedStyle(headline).opacity).toBe("1"), {
      timeout: 2000,
    });
    await expect(headline).toBeVisible();
  }),
  render: () => <HeadlinePreview />,
  tags: ["demo", "visual-skip"],
};
