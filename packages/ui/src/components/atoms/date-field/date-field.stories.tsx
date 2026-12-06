import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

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
