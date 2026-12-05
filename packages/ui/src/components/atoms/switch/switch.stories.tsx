// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
import { Switch } from "./switch";

const meta = {
  component: Switch,
  title: "Utility/Switch",
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="flex items-center gap-2">
      <Switch id="switch-airplane" {...args} />
      <Label htmlFor="switch-airplane">Airplane mode</Label>
    </div>
  ),
};

/** Turns airplane mode on, off from its label, and on again. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const airplane = canvas.getByRole("switch", { name: "Airplane mode" });
    await demo.click(airplane);
    await demo.click(canvas.getByText("Airplane mode"));
    await demo.click(airplane);
    await expect(airplane).toBeChecked();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
