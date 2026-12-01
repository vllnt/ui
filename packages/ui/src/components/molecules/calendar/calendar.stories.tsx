import type { Meta, StoryObj } from "@storybook/react-vite";

import { Calendar } from "./calendar";

const meta = {
  component: Calendar,
  title: "Form/Calendar",
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A month and a today that never move, so a screenshot of a story never drifts. */
const fixed = {
  defaultMonth: new Date(2026, 10, 1),
  today: new Date(2026, 10, 26),
};

export const Default: Story = {};

export const CaptionDropdown: Story = {
  args: {
    ...fixed,
    captionLayout: "dropdown",
    endMonth: new Date(2028, 11, 1),
    startMonth: new Date(2024, 0, 1),
  },
};

export const WeekNumbers: Story = {
  args: { ...fixed, showWeekNumber: true },
};

export const NavLayoutAround: Story = {
  args: { ...fixed, navLayout: "around", numberOfMonths: 2 },
};

export const NavLayoutAfter: Story = {
  args: { ...fixed, navLayout: "after", numberOfMonths: 2 },
};

export const ReverseMonths: Story = {
  args: { ...fixed, numberOfMonths: 2, reverseMonths: true },
};
