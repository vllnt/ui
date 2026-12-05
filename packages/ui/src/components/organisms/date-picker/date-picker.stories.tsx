import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { DatePicker } from "./date-picker";

const meta = {
  component: DatePicker,
  // The calendar is lazy: load its chunk before render, so a story never
  // renders (or a visual diff captures) the Suspense fallback instead.
  loaders: [() => import("../../molecules/calendar/calendar")],
  title: "Form/DatePicker",
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithValue: Story = { args: { value: new Date("2026-04-19T00:00:00.000Z") } };

/**
 * Opens the calendar on April 2026 and picks the 15th.
 */
export const Demo: Story = {
  args: { calendarProps: { defaultMonth: new Date(2026, 3, 1) } },
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: /Pick a date/ }));
    const day = await page.findByRole(
      "gridcell",
      { name: /April 15, 2026/ },
      { timeout: 5000 },
    );
    await demo.click(day);
    await expect(
      canvas.getByRole("button", { name: /April 15, 2026/ }),
    ).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
