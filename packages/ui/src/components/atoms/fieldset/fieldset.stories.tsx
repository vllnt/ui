import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import { Button } from "../button/button";

import { Input } from "../input/input";
import { Label } from "../label/label";
import { Switch } from "../switch/switch";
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

/** Toggles the saved address, disabling and enabling the fields together. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const saved = canvas.getByRole("switch", { name: "Use saved address" });
    const address = within(
      canvas.getByRole("group", { name: "Shipping address" }),
    );
    const street = address.getByRole("textbox", { name: "Street" });
    const city = address.getByRole("textbox", { name: "City" });
    await expect(street).toBeEnabled();
    await expect(city).toBeEnabled();
    await demo.click(saved);
    await expect(street).toBeDisabled();
    await expect(city).toBeDisabled();
    await demo.click(saved);
    await expect(street).toBeEnabled();
    await expect(city).toBeEnabled();
    await demo.click(saved);
    await expect(street).toBeDisabled();
    await expect(city).toBeDisabled();
  }),
  render: function Render() {
    const [saved, setSaved] = useState(false);
    const id = useId();
    return (
      <div className="flex w-80 max-w-full flex-col gap-4">
        <div className="flex items-center gap-2">
          <Switch
            checked={saved}
            id={`${id}-saved`}
            onCheckedChange={setSaved}
          />
          <Label htmlFor={`${id}-saved`}>Use saved address</Label>
        </div>
        <Fieldset disabled={saved}>
          <FieldsetLegend>Shipping address</FieldsetLegend>
          <FieldsetContent>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-street`}>Street</Label>
              <Input defaultValue="24 Garden Lane" id={`${id}-street`} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-city`}>City</Label>
              <Input defaultValue="Cedar Grove" id={`${id}-city`} />
            </div>
          </FieldsetContent>
        </Fieldset>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
