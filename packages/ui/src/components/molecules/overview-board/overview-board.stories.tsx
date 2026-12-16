import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { OverviewBoard } from "./overview-board";

const meta = {
  component: OverviewBoard,
  args: {
    eyebrow: "Operator overview",
    heading: "Morning priorities",
    items: [
      {
        description:
          "Retries that still need intervention after the overnight automation sweep.",
        heading: "Errors",
        id: "errors",
        metric: "3",
        tone: "danger",
      },
      {
        ctaLabel: "Open queue",
        description:
          "Actionable approvals and follow-ups that should land before lunch.",
        heading: "Actions",
        id: "actions",
        metric: "7",
        tone: "warning",
      },
      {
        description:
          "Background automations that already recovered and only need a quick skim.",
        heading: "Runs",
        id: "runs",
        metric: "14",
      },
    ],
    subtitle:
      "A compact summary board for the floating canvas shell right rail or overview route.",
  },
  render: (args) => <OverviewBoard {...args} />,
  title: "Layout/OverviewBoard",
} satisfies Meta<typeof OverviewBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const openQueue = fn();

/**
 * Only the card with a `ctaLabel` gets a button. Tab reaches "Open queue",
 * and Enter and a click each call that card's `handleCtaClick`.
 */
export const OpenQueue: Story = {
  args: {
    items: meta.args.items.map((item) =>
      item.ctaLabel ? { ...item, handleCtaClick: openQueue } : item,
    ),
  },
  play: async ({ canvas, userEvent }) => {
    openQueue.mockClear();
    await expect(canvas.getAllByRole("button")).toHaveLength(1);
    const cta = canvas.getByRole("button", { name: "Open queue" });
    await userEvent.tab();
    await expect(cta).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(cta);
    await expect(openQueue).toHaveBeenCalledTimes(2);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Approve map" }));
    await expect(canvas.getByText("All maps approved.")).toBeVisible();
  }),
  render: () => {
    const [approved, setApproved] = useState(false);
    return (
      <OverviewBoard
        heading="Map reviews"
        className="max-w-md"
        items={[
          {
            id: "reviews",
            heading: "Pending",
            metric: approved ? "0" : "1",
            description: approved
              ? "All maps approved."
              : "The trail map is ready for review.",
            ctaLabel: approved ? undefined : "Approve map",
            handleCtaClick: () => setApproved(true),
          },
        ]}
      />
    );
  },
  // Approving the map changes the pending count and removes the action.
  tags: ["demo", "visual-skip"],
};
