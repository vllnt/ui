import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
import { TimeField } from "./time-field";

const meta = {
  args: {
    "aria-label": "Time",
  },
  component: TimeField,
  title: "Form/TimeField",
} satisfies Meta<typeof TimeField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-48">
      <TimeField {...args} />
    </div>
  ),
};

export const WithValue: Story = {
  args: {
    defaultValue: "08:15",
  },
  render: (args) => (
    <div className="w-48">
      <TimeField {...args} />
    </div>
  ),
};

/** Replaces the time and reports it through `onValueChange`. */
export const TypeATime: Story = {
  args: { defaultValue: "08:15", onValueChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText("Time");
    await expect(field).toHaveValue("08:15");
    await userEvent.clear(field);
    await userEvent.type(field, "14:30");
    await expect(field).toHaveValue("14:30");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("14:30");
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 3900 } },
  play: demoPlay(async (demo, { canvas }) => {
    const field = canvas.getByLabelText<HTMLInputElement>("Pickup time");
    await expect(field).toHaveValue("08:15");
    await demo.setDateOrTime(field, "14:30");
    await expect(field).toHaveValue("14:30");
    await expect(canvas.getByText("Pickup scheduled for 14:30")).toBeVisible();
  }),
  render: function Render() {
    const id = useId();
    const [value, setValue] = useState("08:15");
    return (
      <div className="flex w-48 max-w-full flex-col gap-2">
        <Label htmlFor={id}>Pickup time</Label>
        <TimeField value={value} id={id} onValueChange={setValue} />
        <p aria-live="polite" className="text-sm">
          Pickup scheduled for {value}
        </p>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
