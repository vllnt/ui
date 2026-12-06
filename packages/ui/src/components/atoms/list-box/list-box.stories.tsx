import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ListBox, ListBoxItem } from "./list-box";

const meta = {
  // Every story renders its own options, so the required `children` arg is
  // only a placeholder.
  args: { children: null },
  component: ListBox,
  title: "Form/ListBox",
} satisfies Meta<typeof ListBox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SingleSelect: Story = {
  render: () => (
    <ListBox className="w-64" defaultValue={["pst"]} label="Timezone">
      <ListBoxItem value="utc">UTC</ListBoxItem>
      <ListBoxItem value="est">Eastern</ListBoxItem>
      <ListBoxItem value="pst">Pacific</ListBoxItem>
    </ListBox>
  ),
};

export const MultiSelect: Story = {
  render: () => (
    <ListBox
      className="w-64"
      defaultValue={["react"]}
      label="Frameworks"
      selectionMode="multiple"
    >
      <ListBoxItem value="react">React</ListBoxItem>
      <ListBoxItem value="vue">Vue</ListBoxItem>
      <ListBoxItem disabled value="angular">
        Angular
      </ListBoxItem>
    </ListBox>
  ),
};

/**
 * Picks Eastern, then Central European, from a list of time zones. It ends
 * on Central European.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const eastern = canvas.getByRole("option", { name: "Eastern" });
    await demo.click(eastern);
    await expect(eastern).toHaveAttribute("aria-selected", "true");
    const central = canvas.getByRole("option", { name: "Central European" });
    await demo.click(central);
    await expect(central).toHaveAttribute("aria-selected", "true");
    await expect(eastern).toHaveAttribute("aria-selected", "false");
  }),
  render: () => (
    <ListBox className="w-64" defaultValue={["pst"]} label="Timezone">
      <ListBoxItem value="pst">Pacific</ListBoxItem>
      <ListBoxItem value="est">Eastern</ListBoxItem>
      <ListBoxItem value="utc">UTC</ListBoxItem>
      <ListBoxItem value="cet">Central European</ListBoxItem>
    </ListBox>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
