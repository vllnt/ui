import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { PhoneInput } from "./phone-input";

const meta = {
  args: {
    placeholder: "555 000 1234",
  },
  component: PhoneInput,
  title: "Form/PhoneInput",
} satisfies Meta<typeof PhoneInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <PhoneInput {...args} />
    </div>
  ),
};

export const DefaultCountry: Story = {
  args: {
    defaultCountry: "GB",
  },
  render: (args) => (
    <div className="w-80">
      <PhoneInput {...args} />
    </div>
  ),
};

/** Picks Germany's dialing code, then types the number. */
export const PickACountry: Story = {
  args: { "aria-label": "Phone number", onCountryChange: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const country = canvas.getByRole("combobox", {
      name: "Country dialing code",
    });
    await userEvent.selectOptions(country, "DE");
    await expect(country).toHaveValue("DE");
    await expect(canvas.getByRole("option", { name: "+49" })).toHaveProperty(
      "selected",
      true,
    );
    await expect(args.onCountryChange).toHaveBeenCalledOnce();
    await expect(args.onCountryChange).toHaveBeenCalledWith("DE");
    const number = canvas.getByRole("textbox", { name: "Phone number" });
    await userEvent.type(number, "30 1234567");
    await expect(number).toHaveValue("30 1234567");
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
