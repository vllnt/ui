// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
import { Checkbox } from "./checkbox";

const meta = {
  component: Checkbox,
  title: "Core/Checkbox",
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="flex items-center gap-2">
      <Checkbox id="checkbox-terms" {...args} />
      <Label htmlFor="checkbox-terms">Accept terms and conditions</Label>
    </div>
  ),
};

/** Accepts the terms, unticks them from the label, and accepts them again. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const terms = canvas.getByRole("checkbox", { name: "Accept terms and conditions" });
    await demo.click(terms);
    await demo.click(canvas.getByText("Accept terms and conditions"));
    await demo.click(terms);
    await expect(terms).toBeChecked();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
