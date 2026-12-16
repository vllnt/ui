import { expect, waitFor } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { TextField } from "./text-field";

const meta = {
  args: {
    label: "Email",
    placeholder: "you@example.com",
  },
  component: TextField,
  title: "Form/TextField",
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    description: "We will never share your email address.",
  },
};

export const WithError: Story = {
  args: {
    defaultValue: "not-an-email",
    error: "Enter a valid email address.",
  },
};

export const Disabled: Story = { args: { disabled: true, value: "locked@example.com" } };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EmailField() {
  const [value, setValue] = React.useState("");
  const invalid = value.length > 0 && !EMAIL_PATTERN.test(value);
  return (
    <TextField
      description="We will never share your email address."
      error={invalid ? "Enter a valid email address." : undefined}
      label="Email"
      onChange={(event) => {
        setValue(event.target.value);
      }}
      placeholder="you@example.com"
      rootClassName="w-72"
      type="email"
      value={value}
    />
  );
}

/**
 * Types a partial address, which shows the error, then finishes it, which
 * clears the error. It ends on a valid address.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Email" });
    await demo.type(field, "ada");
    await expect(canvas.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await demo.wait(600);
    await demo.type(field, "@example.com");
    await waitFor(() => expect(canvas.queryByRole("alert")).toBeNull());
    await expect(field).toHaveValue("ada@example.com");
    await expect(field).not.toHaveAttribute("aria-invalid");
  }),
  render: () => <EmailField />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
