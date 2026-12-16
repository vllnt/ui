import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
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

function RevealPreview(args: ComponentProps<typeof BlurReveal>) {
  const [shown, setShown] = useState(false);
  return (
    <div className="grid gap-4">
      <button
        className="w-fit rounded-md border px-3 py-2 text-sm"
        onClick={() => setShown(true)}
        type="button"
      >
        Reveal preview
      </button>
      {shown && <BlurReveal {...args}>Preview ready</BlurReveal>}
    </div>
  );
}

export const Demo: Story = {
  args: { delay: 200 },
  parameters: { demo: { durationMs: 3900 } },
  play: demoPlay(async (demo, { canvas }) => {
    await expect(canvas.queryByText("Preview ready")).not.toBeInTheDocument();
    await demo.click(canvas.getByRole("button", { name: "Reveal preview" }));
    const preview = canvas.getByText("Preview ready");
    await waitFor(() => expect(getComputedStyle(preview).opacity).toBe("1"), {
      timeout: 2000,
    });
    await expect(preview).toBeVisible();
  }),
  render: (args) => <RevealPreview {...args} />,
  tags: ["demo", "visual-skip"],
};
