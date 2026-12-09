import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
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

export const Demo: Story = {
  args: Strong.args,
  parameters: { demo: { durationMs: 4600 }, storyGate: { motion: true } },
  play: demoPlay(async (demo, { canvas }) => {
    const card = canvas.getByTestId("magnetic-card");
    const label = canvas.getByText("Studio pass");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await demo.hover(label);
    await waitFor(() =>
      expect(card.style.transform).toMatch(reduced ? /^$/ : /^translate\(-/),
    );
    const caption = canvas.getByText("Move away to release the card");
    await demo.hover(caption);
    await waitFor(() => expect(card.style.transform).toBe(""));
    await expect(caption).toBeVisible();
  }),
  render: (args) => (
    <figure className="grid justify-items-start gap-4">
      <Magnetic
        {...args}
        className={`${args.className ?? ""} pr-12`}
        data-testid="magnetic-card"
      >
        <span>Studio pass</span>
      </Magnetic>
      <figcaption className="text-sm">Move away to release the card</figcaption>
    </figure>
  ),
  // The scripted interaction changes the story during visual captures.
  tags: ["demo", "visual-skip"],
};
