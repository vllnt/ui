import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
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

export const Demo: Story = {
  parameters: { demo: { durationMs: 5900 } },
  play: demoPlay(async (demo, { canvas }) => {
    const country = canvas.getByRole("combobox", {
      name: "Country dialing code",
    });
    const number = canvas.getByRole("textbox", { name: "Contact number" });
    await expect(country).toHaveValue("US");
    await demo.selectOptions(country, "GB");
    await expect(country).toHaveValue("GB");
    await demo.type(number, "20 7946 0958");
    await expect(number).toHaveValue("20 7946 0958");
    await expect(canvas.getByText("Contact: +44 20 7946 0958")).toBeVisible();
  }),
  render: function Render() {
    const id = useId();
    const [country, setCountry] = useState("US");
    const [number, setNumber] = useState("");
    return (
      <div className="flex w-72 max-w-full flex-col gap-2">
        <Label htmlFor={id}>Contact number</Label>
        <PhoneInput
          countries={[
            { code: "US", dialCode: "+1", label: "United States" },
            { code: "GB", dialCode: "+44", label: "United Kingdom" },
          ]}
          defaultCountry="US"
          id={id}
          onChange={(event) => setNumber(event.target.value)}
          onCountryChange={setCountry}
        />
        <p className="text-sm">
          Contact:{" "}
          {number
            ? `${country === "GB" ? "+44" : "+1"} ${number}`
            : "No number entered"}
        </p>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
