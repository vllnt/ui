import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ShinyButton } from "./shiny-button";

const meta = {
  args: {
    children: "Learn more",
  },
  component: ShinyButton,
  title: "Effects/ShinyButton",
} satisfies Meta<typeof ShinyButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * The button takes focus from Tab, and Enter, Space and a click each call
 * `onClick` once. The sheen stays parked under reduced motion.
 */
export const Activate: Story = {
  args: { onClick: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Learn more" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(3);
    const sheen = button.querySelector<HTMLElement>('[aria-hidden="true"]');
    // The story gate runs with reduced motion, so it checks only the "none"
    // path; the "shimmer" branch runs when motion is on.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(sheen ? getComputedStyle(sheen).animationName : "").toBe(
      reduced ? "none" : "shimmer",
    );
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

function SaveDraft() {
  const [saved, setSaved] = useState(false);
  return (
    <div className="grid justify-items-start gap-3">
      <ShinyButton disabled={saved} onClick={() => setSaved(true)}>
        Save draft
      </ShinyButton>
      <p className="text-sm text-muted-foreground" role="status">
        {saved ? "Draft saved" : "Unsaved changes"}
      </p>
    </div>
  );
}

export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const save = canvas.getByRole("button", { name: "Save draft" });
    await demo.click(save);
    await expect(canvas.getByRole("status")).toHaveTextContent("Draft saved");
    await expect(save).toBeDisabled();
  }),
  render: () => <SaveDraft />,
  tags: ["demo", "visual-skip"],
};
