import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ShimmerButton } from "./shimmer-button";

const meta = {
  args: {
    children: "Get started",
  },
  component: ShimmerButton,
  title: "Effects/ShimmerButton",
} satisfies Meta<typeof ShimmerButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Slow: Story = { args: { shimmerDuration: 4 } };

/**
 * The button takes focus from Tab, and Enter, Space and a click each call
 * `onClick` once. The sheen stays parked under reduced motion.
 */
export const Activate: Story = {
  args: { onClick: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Get started" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(3);
    const sheen = button.querySelector<HTMLElement>('[aria-hidden="true"]');
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(sheen ? getComputedStyle(sheen).animationName : "").toBe(
      reduced ? "none" : "shimmer",
    );
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

function WorkspacePreview(args: ComponentProps<typeof ShimmerButton>) {
  const [opened, setOpened] = useState(false);
  return (
    <div className="grid justify-items-start gap-4 p-4">
      <ShimmerButton {...args} onClick={() => setOpened(true)} />
      <p role="status">{opened ? "Workspace opened" : "Workspace ready"}</p>
    </div>
  );
}

export const Demo: Story = {
  args: { children: "Open workspace" },
  parameters: { demo: { durationMs: 3500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Open workspace" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("Workspace opened");
  }),
  render: (args) => <WorkspacePreview {...args} />,
  tags: ["demo", "visual-skip"],
};
