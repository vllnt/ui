import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { RangeCalendar } from "./range-calendar";

const meta = {
  component: RangeCalendar,
  title: "Form/RangeCalendar",
} satisfies Meta<typeof RangeCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SingleMonth: Story = { args: { numberOfMonths: 1 } };

export const Preselected: Story = {
  args: {
    defaultValue: {
      from: new Date(2026, 5, 10),
      to: new Date(2026, 5, 17),
    },
  },
};

/**
 * From a start of 1 June 2026, picks the 9th as the end, then stretches the
 * range to the 16th. It ends on 1–16 June 2026.
 */
export const Demo: Story = {
  args: { defaultValue: { from: new Date(2026, 5, 1) }, numberOfMonths: 1 },
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const june = canvas.getByRole("grid", { name: "June 2026" });
    const day = (date: number) =>
      canvas.getByRole("gridcell", { name: new RegExp(`June ${date}, 2026`) });
    await demo.click(day(9));
    await expect(day(5)).toHaveAttribute("aria-selected", "true");
    await demo.click(day(16));
    await expect(day(12)).toHaveAttribute("aria-selected", "true");
    await expect(june).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
