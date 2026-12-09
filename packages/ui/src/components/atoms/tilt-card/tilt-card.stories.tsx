import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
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

export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 }, storyGate: { motion: true } },
  play: demoPlay(async (demo, { canvas }) => {
    const card = canvas.getByTestId("tilt-pass");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await demo.hover(canvas.getByText("Gallery"));
    await waitFor(() =>
      expect(card.style.transform).toMatch(reduced ? /^$/ : /rotateY\(-/),
    );
    await demo.hover(canvas.getByText("Admit one"));
    await waitFor(() =>
      expect(card.style.transform).toMatch(reduced ? /^$/ : /rotateY\([1-9]/),
    );
  }),
  render: () => (
    <TiltCard
      className="grid w-56 gap-10 rounded-xl border bg-card p-5 text-card-foreground shadow-sm"
      data-testid="tilt-pass"
    >
      <strong className="justify-self-start">Gallery</strong>
      <span className="justify-self-end text-sm">Admit one</span>
    </TiltCard>
  ),
  tags: ["demo", "visual-skip"],
};
