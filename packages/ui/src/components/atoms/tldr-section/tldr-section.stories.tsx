// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { TLDRSection } from "./tldr-section";

const meta = {
  args: {
    children:
      "ui-sdk behaviors handle focus and keyboard behaviour; this library adds tokens, variants and composition.",
    label: "TL;DR",
  },
  component: TLDRSection,
  title: "Content/TldrSection",
} satisfies Meta<typeof TLDRSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Enter expands the summary and clicking the trigger collapses it again. */
export const ToggleSummary: Story = {
  args: { onOpenChange: fn() },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ args, canvas, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: args.label });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    const initialSummary = canvas.queryByText(meta.args.children);
    if (initialSummary) await expect(initialSummary).not.toBeVisible();
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onOpenChange).toHaveBeenCalledTimes(1);
    await expect(args.onOpenChange).toHaveBeenNthCalledWith(1, true);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(canvas.getByText(meta.args.children)).toBeVisible());

    await userEvent.click(trigger);
    await expect(args.onOpenChange).toHaveBeenCalledTimes(2);
    await expect(args.onOpenChange).toHaveBeenNthCalledWith(2, false);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByText(meta.args.children)).not.toBeInTheDocument();
  },
  tags: ["visual-skip"],
};

export const Demo: Story = {
  args: {
    children: "Keyboard shortcuts are now available.",
    label: "Release summary",
  },
  parameters: { demo: { durationMs: 3800 } },
  play: demoPlay(async (demo, { args, canvas }) => {
    const summary = canvas.getByRole("button", { name: args.label });
    await expect(summary).toHaveAttribute("aria-expanded", "false");
    await demo.click(summary);
    await expect(summary).toHaveAttribute("aria-expanded", "true");
    await waitFor(
      () => expect(canvas.getByText("Keyboard shortcuts are now available.")).toBeVisible(),
      { timeout: 2000 },
    );
  }),
  tags: ["demo", "visual-skip"],
};
