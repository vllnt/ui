import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { SearchField } from "./search-field";

const meta = {
  args: {
    placeholder: "Search...",
  },
  component: SearchField,
  title: "Form/SearchField",
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-72">
      <SearchField {...args} />
    </div>
  ),
};

export const WithValue: Story = {
  args: {
    defaultValue: "design tokens",
  },
  render: (args) => (
    <div className="w-72">
      <SearchField {...args} />
    </div>
  ),
};

/**
 * Searches for "dialog", clears the field with its clear button and searches
 * for "tokens". It ends with "tokens" in the field.
 */
export const Demo: Story = {
  args: { "aria-label": "Search components" },
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const search = canvas.getByRole("searchbox", { name: "Search components" });
    await demo.type(search, "dialog");
    await expect(search).toHaveValue("dialog");
    await demo.click(canvas.getByRole("button", { name: "Clear search" }));
    await expect(search).toHaveValue("");
    await demo.type(search, "tokens");
    await expect(search).toHaveValue("tokens");
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
