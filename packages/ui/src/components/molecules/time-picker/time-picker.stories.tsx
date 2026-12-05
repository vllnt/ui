import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { TimePicker } from "./time-picker";

const meta = {
  args: {
    placeholder: "Select time",
  },
  component: TimePicker,
  title: "Form/TimePicker",
} satisfies Meta<typeof TimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-48">
      <TimePicker {...args} />
    </div>
  ),
};

export const WithValue: Story = {
  args: {
    defaultValue: "09:30",
  },
  render: (args) => (
    <div className="w-48">
      <TimePicker {...args} />
    </div>
  ),
};

/** Opens the picker and sets 09:30. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: /Select time/ }));
    const hours = await page.findByRole("listbox", { name: "Hour" }, { timeout: 5000 });
    await demo.click(within(hours).getByRole("option", { name: "09" }));
    const minutes = page.getByRole("listbox", { name: "Minute" });
    await demo.click(within(minutes).getByRole("option", { name: "30" }));
    await expect(canvas.getByRole("button", { name: /09:30/ })).toBeVisible();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
