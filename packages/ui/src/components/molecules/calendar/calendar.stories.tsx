import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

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

/** A single-date calendar that keeps its pick in state. */
function PickADay() {
  const [selected, setSelected] = useState<Date | undefined>();
  return (
    <Calendar
      {...fixed}
      mode="single"
      onSelect={setSelected}
      selected={selected}
    />
  );
}

/** Picks November 12, then goes to December and picks the 3rd. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("gridcell", { name: /November 12/ }));
    await demo.click(canvas.getByRole("button", { name: "Go to the Next Month" }));
    const december = await canvas.findByRole("grid", { name: "December 2026" });
    const day = within(december).getByRole("gridcell", { name: /^3, .*December 3, 2026/ });
    await demo.click(day);
    await expect(december).toBeVisible();
    await expect(day).toHaveAttribute("aria-selected", "true");
  }),
  render: () => <PickADay />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
