import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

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
