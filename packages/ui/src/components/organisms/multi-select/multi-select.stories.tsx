import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { MultiSelect } from "./multi-select";

const options = [
  { label: "React", value: "react" },
  { label: "Vue", value: "vue" },
  { label: "Svelte", value: "svelte" },
  { label: "Solid", value: "solid" },
];

const meta = {
  args: {
    options: options,
    "aria-label": "Frameworks",
    placeholder: "Select frameworks",
  },
  component: MultiSelect,
  title: "Form/MultiSelect",
} satisfies Meta<typeof MultiSelect>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Searchable: Story = { args: { searchable: true } };

/** The list open with no search field: the list takes focus and shows the ring. */
export const Open: Story = {
  args: { defaultOpen: true, defaultValue: ["vue"] },
};

function ControlledMultiSelectDemo(props: React.ComponentProps<typeof MultiSelect>) {
  const [value, setValue] = React.useState(["react", "vue"]);

  return (
    <div className="w-full max-w-sm">
      <MultiSelect {...props} onValueChange={setValue} value={value} />
    </div>
  );
}

export const Controlled: Story = {
  args: {
    searchable: true,
  },
  render: (args) => <ControlledMultiSelectDemo {...args} />,
};

/** Opens the list, picks React, then Svelte, and closes it: both show in the trigger. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("combobox", { name: "Frameworks" }));
    const list = await page.findByRole("listbox", {}, { timeout: 5000 });
    await demo.click(within(list).getByRole("option", { name: "React" }));
    await demo.click(within(list).getByRole("option", { name: "Svelte" }));
    const trigger = canvas.getByRole("combobox", { name: "Frameworks" });
    await demo.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toHaveTextContent("React");
    await expect(trigger).toHaveTextContent("Svelte");
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
