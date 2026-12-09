import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
import { NativeSelect } from "./native-select";

const meta = {
  component: NativeSelect,
  title: "Form/NativeSelect",
} satisfies Meta<typeof NativeSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <NativeSelect aria-label="Timezone" className="w-72" defaultValue="utc">
      <option value="utc">UTC</option>
      <option value="est">Eastern</option>
      <option value="pst">Pacific</option>
    </NativeSelect>
  ),
};

export const Disabled: Story = {
  render: () => (
    <NativeSelect aria-label="Timezone" className="w-72" disabled>
      <option value="utc">UTC</option>
    </NativeSelect>
  ),
};

/** Chooses Pacific from the list and reports the change. */
export const ChooseAnOption: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const select = canvas.getByRole("combobox", { name: "Timezone" });
    await expect(select).toHaveValue("utc");
    await userEvent.selectOptions(select, "Pacific");
    await expect(select).toHaveValue("pst");
    await expect(args.onChange).toHaveBeenCalledOnce();
  },
  render: (args) => (
    <NativeSelect
      aria-label="Timezone"
      className="w-72"
      defaultValue="utc"
      onChange={args.onChange}
    >
      <option value="utc">UTC</option>
      <option value="est">Eastern</option>
      <option value="pst">Pacific</option>
    </NativeSelect>
  ),
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 3900 } },
  play: demoPlay(async (demo, { canvas }) => {
    const timezone = canvas.getByRole("combobox", {
      name: "Meeting time zone",
    });
    await expect(timezone).toHaveValue("utc");
    await demo.selectOptions(timezone, "pacific");
    await expect(timezone).toHaveValue("pacific");
    await expect(
      canvas.getByText("Meeting time: 9:00 AM Pacific"),
    ).toBeVisible();
  }),
  render: function Render() {
    const id = useId();
    const [timezone, setTimezone] = useState("utc");
    return (
      <div className="flex w-72 max-w-full flex-col gap-2">
        <Label htmlFor={id}>Meeting time zone</Label>
        <NativeSelect
          id={id}
          onChange={(event) => setTimezone(event.target.value)}
          value={timezone}
        >
          <option value="utc">UTC</option>
          <option value="pacific">Pacific</option>
        </NativeSelect>
        <p aria-live="polite" className="text-sm">
          Meeting time: {timezone === "utc" ? "5:00 PM UTC" : "9:00 AM Pacific"}
        </p>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
