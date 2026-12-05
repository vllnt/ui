import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ColorPicker } from "./color-picker";

const meta = {
  component: ColorPicker,
  title: "Form/ColorPicker",
} satisfies Meta<typeof ColorPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-56">
      <ColorPicker {...args} />
    </div>
  ),
};

export const CustomDefault: Story = {
  args: {
    defaultValue: "#a855f7",
  },
  render: (args) => (
    <div className="w-56">
      <ColorPicker {...args} />
    </div>
  ),
};

/**
 * Opens the picker and tries three swatches. It ends open on violet, with
 * the trigger showing the new value.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: /#3b82f6/i });
    await demo.click(trigger);
    const picker = await page.findByRole("dialog", { name: "Choose colour" });
    for (const swatch of ["#f97316", "#14b8a6", "#a855f7"]) {
      await demo.click(within(picker).getByRole("button", { name: swatch }));
      await expect(within(picker).getByRole("button", { name: swatch })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    await expect(within(picker).getByRole("textbox", { name: "Hex value" })).toHaveValue("#a855f7");
    await expect(trigger).toHaveTextContent("#a855f7");
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
