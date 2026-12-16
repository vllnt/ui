import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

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

function WorkspaceField() {
  const [code, setCode] = useState("");
  const invalid = code.length < 3;

  return (
    <Field className="w-72 max-w-full" invalid={invalid}>
      <FieldLabel>Workspace code</FieldLabel>
      <FieldControl>
        <Input onChange={(event) => setCode(event.target.value)} value={code} />
      </FieldControl>
      <FieldDescription>Use a short code for this workspace.</FieldDescription>
      {invalid ? (
        <FieldError>Enter at least three characters.</FieldError>
      ) : (
        <p role="status">Workspace code is ready.</p>
      )}
    </Field>
  );
}

/** Complete the field and clear its validation error. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const input = canvas.getByRole("textbox", { name: "Workspace code" });
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription(
      "Use a short code for this workspace. Enter at least three characters.",
    );
    await demo.type(input, "LAB");
    await expect(input).toHaveValue("LAB");
    await expect(input).not.toHaveAttribute("aria-invalid");
    await expect(canvas.getByText("Workspace code is ready.")).toBeVisible();
  }),
  render: () => <WorkspaceField />,
  tags: ["demo", "visual-skip"],
};
