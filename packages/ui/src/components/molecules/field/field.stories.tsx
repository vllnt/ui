import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Fieldset, FieldsetLegend } from "../../atoms/fieldset/fieldset";
import { Input } from "../../atoms/input/input";
import {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "./field";

const meta = {
  args: { children: null },
  component: Field,
  title: "Form/Field",
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Field className="w-72">
      <FieldLabel>Email</FieldLabel>
      <FieldControl>
        <Input placeholder="you@example.com" type="email" />
      </FieldControl>
      <FieldDescription>We will never share your email.</FieldDescription>
    </Field>
  ),
};

export const Invalid: Story = {
  render: () => (
    <Field className="w-72" invalid>
      <FieldLabel>Password</FieldLabel>
      <FieldControl>
        <Input type="password" />
      </FieldControl>
      <FieldError>Must be at least 8 characters.</FieldError>
    </Field>
  ),
};

export const Horizontal: Story = {
  render: () => (
    <Field className="w-96" orientation="horizontal">
      <FieldLabel>Subscribe</FieldLabel>
      <FieldControl>
        <Input placeholder="name@example.com" />
      </FieldControl>
    </Field>
  ),
};

export const ContactDetails: Story = {
  play: async ({ canvas, userEvent }) => {
    const group = within(
      canvas.getByRole("group", { name: "Contact details" }),
    );
    const name = group.getByRole("textbox", { name: "Full name" });
    const email = group.getByRole("textbox", { name: "Work email" });
    const label = group.getByText("Work email", { selector: "label" });
    const description = group.getByText("Use your company address.");
    const error = group.getByRole("alert");

    await expect(name).not.toHaveAttribute("aria-invalid");
    await expect(name).not.toHaveAttribute("aria-describedby");
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(error).toHaveTextContent("Enter a valid work email address.");
    await expect(email).toHaveAttribute(
      "aria-describedby",
      `${description.id} ${error.id}`,
    );
    await expect(email).toHaveAccessibleDescription(
      "Use your company address. Enter a valid work email address.",
    );

    name.focus();
    await expect(name).toHaveFocus();
    await userEvent.click(label);
    await expect(email).toHaveFocus();
  },
  render: () => (
    <Fieldset className="w-72">
      <FieldsetLegend>Contact details</FieldsetLegend>
      <Field>
        <FieldLabel>Full name</FieldLabel>
        <FieldControl>
          <Input autoComplete="name" />
        </FieldControl>
      </Field>
      <Field invalid>
        <FieldLabel>Work email</FieldLabel>
        <FieldControl>
          <Input autoComplete="email" type="email" />
        </FieldControl>
        <FieldDescription>Use your company address.</FieldDescription>
        <FieldError>Enter a valid work email address.</FieldError>
      </Field>
    </Fieldset>
  ),
  // This story tests behavior, and Invalid already holds the visual shot.
  tags: ["visual-skip"],
};
