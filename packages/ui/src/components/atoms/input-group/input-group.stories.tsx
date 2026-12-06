import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Search } from "lucide-react";

import { InputGroup, InputGroupAddon, InputGroupInput } from "./input-group";

const meta = {
  component: InputGroup,
  title: "Form/InputGroup",
} satisfies Meta<typeof InputGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LeadingIcon: Story = {
  render: () => (
    <InputGroup className="w-72">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput placeholder="Search..." />
    </InputGroup>
  ),
};

export const TrailingText: Story = {
  render: () => (
    <InputGroup className="w-72">
      <InputGroupInput placeholder="0.00" />
      <InputGroupAddon align="trailing">USD</InputGroupAddon>
    </InputGroup>
  ),
};

export const PrefixText: Story = {
  render: () => (
    <InputGroup className="w-72">
      <InputGroupAddon>https://</InputGroupAddon>
      <InputGroupInput placeholder="example.com" />
    </InputGroup>
  ),
};

/**
 * Tab reaches the input and typing fills it. The whole group shows the focus
 * ring while the input inside it has focus, and drops it when focus leaves.
 */
export const TypeAndFocus: Story = {
  play: async ({ canvas, userEvent }) => {
    const group = canvas.getByRole("group");
    const input = canvas.getByRole("textbox");
    await expect(getComputedStyle(group).boxShadow).toBe("none");
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await expect(getComputedStyle(group).boxShadow).not.toBe("none");
    await userEvent.type(input, "tabs");
    await expect(input).toHaveValue("tabs");
    await userEvent.tab();
    await expect(input).not.toHaveFocus();
    await expect(getComputedStyle(group).boxShadow).toBe("none");
  },
  render: LeadingIcon.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
