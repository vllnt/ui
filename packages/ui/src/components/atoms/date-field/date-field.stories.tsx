import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
import { DateField } from "./date-field";

const meta = {
  args: {
    "aria-label": "Date",
  },
  component: DateField,
  title: "Form/DateField",
} satisfies Meta<typeof DateField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-52">
      <DateField {...args} />
    </div>
  ),
};

export const WithValue: Story = {
  args: {
    defaultValue: "2026-06-17",
  },
  render: (args) => (
    <div className="w-52">
      <DateField {...args} />
    </div>
  ),
};

/** Types a date and reports it through `onValueChange`. */
export const TypeADate: Story = {
  args: { onValueChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText("Date");
    await userEvent.type(field, "2026-12-06");
    await expect(field).toHaveValue("2026-12-06");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("2026-12-06");
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 3900 } },
  play: demoPlay(async (demo, { canvas }) => {
    const field = canvas.getByLabelText<HTMLInputElement>("Delivery date");
    await expect(field).toHaveValue("2026-12-06");
    await demo.setDateOrTime(field, "2026-12-09");
    await expect(field).toHaveValue("2026-12-09");
    await expect(
      canvas.getByText("Delivery scheduled for 2026-12-09"),
    ).toBeVisible();
  }),
  render: function Render() {
    const id = useId();
    const [value, setValue] = useState("2026-12-06");
    return (
      <div className="flex w-56 max-w-full flex-col gap-2">
        <Label htmlFor={id}>Delivery date</Label>
        <DateField value={value} id={id} onValueChange={setValue} />
        <p aria-live="polite" className="text-sm">
          Delivery scheduled for {value}
        </p>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
