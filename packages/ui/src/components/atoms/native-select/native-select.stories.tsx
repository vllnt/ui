import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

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
