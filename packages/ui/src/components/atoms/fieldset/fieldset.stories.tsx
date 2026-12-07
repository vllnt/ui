import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import { Button } from "../button/button";

import { Input } from "../input/input";
import { Label } from "../label/label";
import { Fieldset, FieldsetContent, FieldsetLegend } from "./fieldset";

const meta = {
  component: Fieldset,
  title: "Form/Fieldset",
} satisfies Meta<typeof Fieldset>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: ({ disabled }) => (
    <Fieldset className="w-80" disabled={disabled}>
      <FieldsetLegend>Shipping address</FieldsetLegend>
      <FieldsetContent>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="street">Street</Label>
          <Input id="street" placeholder="123 Main St" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="city">City</Label>
          <Input id="city" placeholder="Springfield" />
        </div>
      </FieldsetContent>
    </Fieldset>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Fieldset className="w-80" disabled>
      <FieldsetLegend>Disabled group</FieldsetLegend>
      <FieldsetContent>
        <Input placeholder="Cannot edit" />
      </FieldsetContent>
    </Fieldset>
  ),
};

/** Disabling the group blocks all its controls and removes them from Tab order. */
export const DisabledControls: Story = {
  args: { disabled: true },
  decorators: [
    (Story) => (
      <>
        <Story />
        <Button className="mt-4">Continue</Button>
      </>
    ),
  ],
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const group = canvas.getByRole("group", { name: "Shipping address" });
    const input = within(group).getByRole("textbox", { name: "City" });
    await pressStoryKey(userEvent, "Tab");
    await expect(
      canvas.getByRole("button", { name: "Continue" }),
    ).toHaveFocus();
    await userEvent.type(input, "Springfield");
    await expect(input).toHaveValue("");
  },
  render: Default.render,
  // The play moves focus while Visual Diff would capture it.
  tags: ["visual-skip"],
};
