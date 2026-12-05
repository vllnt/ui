// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
import { Input } from "./input";

const meta = {
  component: Input,
  title: "Core/Input",
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="grid w-72 gap-2">
      <Label htmlFor="input-email">Email</Label>
      <Input id="input-email" placeholder="you@example.com" type="email" {...args} />
    </div>
  ),
};

/** Types an email address. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const email = canvas.getByRole("textbox", { name: "Email" });
    await demo.type(email, "ada@example.com");
    await expect(email).toHaveValue("ada@example.com");
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
