import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { withWrapper } from "../../../../.storybook/decorators";

import {
  TimelineScrubber,
  type TimelineScrubberProps,
} from "./timeline-scrubber";

const meta = {
  args: {
    end: 3600,
    formatValue: (v: number) => `${Math.round(v / 60)}m`,
    onValueChange: () => undefined,
    start: 0,
    ticks: [
      { id: "deploy", tone: "primary", value: 600 },
      { id: "alert", tone: "danger", value: 2400 },
    ],
    tone: "primary",
    value: 1800,
  },
  component: TimelineScrubber,
  decorators: [withWrapper("w-72 bg-muted/30 p-4")],
  title: "Canvas/TimelineScrubber",
} satisfies Meta<typeof TimelineScrubber>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NoTicks: Story = { args: { ticks: undefined } };
export const Warning: Story = { args: { tone: "warn", value: 3000 } };
export const RawValues: Story = {
  args: { formatValue: undefined, ticks: undefined },
};

function ScrubberWithState(props: TimelineScrubberProps) {
  const [value, setValue] = useState(props.value);
  return (
    <TimelineScrubber
      {...props}
      onValueChange={(next) => {
        setValue(next);
        props.onValueChange(next);
      }}
      value={value}
    />
  );
}

/**
 * Scrubs to 45 minutes, then to the end. The cursor label and the filled
 * track follow the value. Synthetic arrow keys do not move a native range
 * input, so the play function sets its value the way a drag does.
 */
export const Scrub: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const slider = canvas.getByRole("slider", { name: "Timeline scrubber" });
    const cursor = canvasElement.querySelector(
      "[data-timeline-scrubber-cursor]",
    );
    const fill = canvasElement.querySelector<HTMLElement>(
      "[data-timeline-scrubber-fill]",
    );
    fireEvent.change(slider, { target: { value: "2700" } });
    await expect(args.onValueChange).toHaveBeenLastCalledWith(2700);
    await expect(slider).toHaveValue("2700");
    await expect(cursor).toHaveTextContent("45m");
    await expect(fill?.style.width).toBe("75%");
    fireEvent.change(slider, { target: { value: "3600" } });
    await expect(args.onValueChange).toHaveBeenLastCalledWith(3600);
    await expect(cursor).toHaveTextContent("60m");
    await expect(fill?.style.width).toBe("100%");
  },
  render: (args) => <ScrubberWithState {...args} />,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

function ChapterPreview(props: TimelineScrubberProps) {
  const [value, setValue] = useState(props.start);
  return (
    <div className="grid gap-4">
      <TimelineScrubber {...props} onValueChange={setValue} value={value} />
      <button
        className="w-fit rounded-md border px-3 py-2 text-sm"
        onClick={() => setValue(2400)}
        type="button"
      >
        Jump to alert
      </button>
    </div>
  );
}

export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Jump to alert" }));
    await expect(canvas.getByRole("slider")).toHaveValue("2400");
    await expect(canvas.getByText("40m")).toBeVisible();
  }),
  render: (args) => <ChapterPreview {...args} />,
  tags: ["demo", "visual-skip"],
};
