import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { PasswordInput } from "./password-input";

const meta = {
  args: {
    placeholder: "Enter password",
  },
  component: PasswordInput,
  title: "Form/PasswordInput",
} satisfies Meta<typeof PasswordInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Types a password, then shows it. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const field = canvas.getByPlaceholderText("Enter password");
    await demo.type(field, "correct horse");
    await demo.click(canvas.getByRole("button", { name: "Show password" }));
    await expect(field).toHaveValue("correct horse");
    await expect(field).toHaveAttribute("type", "text");
    await expect(canvas.getByRole("button", { name: "Hide password" })).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
