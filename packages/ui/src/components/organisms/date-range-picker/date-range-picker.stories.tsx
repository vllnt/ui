import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { DateRangePicker } from "./date-range-picker";

const meta = {
  args: {
    placeholder: "Pick a date range",
  },
  component: DateRangePicker,
  title: "Form/DateRangePicker",
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-72">
      <DateRangePicker {...args} />
    </div>
  ),
};

export const Preselected: Story = {
  args: {
    defaultValue: {
      from: new Date(2026, 5, 10),
      to: new Date(2026, 5, 17),
    },
  },
  render: (args) => (
    <div className="w-72">
      <DateRangePicker {...args} />
    </div>
  ),
};

/**
 * Opens the calendar on a trip that has a start date, picks the end date
 * and then a later one. It ends open, on 1 to 16 June 2026.
 */
export const Demo: Story = {
  args: { defaultValue: { from: new Date(2026, 5, 1) } },
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: /Jun 1, 2026/ }));
    const calendar = await page.findByRole("dialog", { name: "Choose date range" });
    const ninth = await within(calendar).findByRole(
      "gridcell",
      { name: /June 9, 2026/ },
      { timeout: 5000 },
    );
    await demo.click(ninth);
    await expect(canvas.getByRole("button", { name: /Jun 1, 2026 – Jun 9, 2026/ })).toBeVisible();
    await demo.click(within(calendar).getByRole("gridcell", { name: /June 16, 2026/ }));
    await expect(canvas.getByRole("button", { name: /Jun 1, 2026 – Jun 16, 2026/ })).toBeVisible();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
