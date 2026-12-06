import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { BottomActivityStrip } from "./bottom-activity-strip";

const noop = (): void => undefined;

const meta = {
  args: {
    events: [
      { id: "1", label: "deploy ok", onActivate: noop, tone: "success", ts: "12s" },
      { id: "2", label: "queue spike", onActivate: noop, tone: "warn", ts: "1m" },
      { id: "3", label: "alert resolved", onActivate: noop, tone: "info", ts: "3m" },
      { id: "4", label: "p95 trip", onActivate: noop, tone: "danger", ts: "5m" },
      { id: "5", label: "agent idle", onActivate: noop, ts: "8m" },
    ],
  },
  component: BottomActivityStrip,
  decorators: [withWrapper("w-[480px]")],
  title: "Canvas/BottomActivityStrip",
} satisfies Meta<typeof BottomActivityStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { events: [] } };
export const Capped: Story = { args: { maxEvents: 3 } };

export const NonInteractive: Story = {
  args: {
    events: [
      { id: "1", label: "deploy ok", tone: "success", ts: "12s" },
      { id: "2", label: "queue spike", tone: "warn", ts: "1m" },
    ],
  },
};

function StripWithDetail(props: React.ComponentProps<typeof BottomActivityStrip>) {
  const [shown, setShown] = React.useState<React.ReactNode>();
  return (
    <div className="flex flex-col gap-2">
      <BottomActivityStrip
        {...props}
        events={props.events.map((event) => ({
          ...event,
          onActivate: () => {
            setShown(event.label);
          },
        }))}
      />
      <p className="text-xs text-muted-foreground">
        {shown ? `Showing: ${shown}` : "Pick an event to inspect it."}
      </p>
    </div>
  );
}

/**
 * Opens the queue spike, then the p95 trip, from the strip. It ends on the
 * p95 trip.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: /queue spike/ }));
    await expect(canvas.getByText("Showing: queue spike")).toBeVisible();
    await demo.click(canvas.getByRole("button", { name: /p95 trip/ }));
    await expect(canvas.getByText("Showing: p95 trip")).toBeVisible();
  }),
  render: (args) => <StripWithDetail {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
