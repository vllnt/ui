import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Button } from "../button/button";
import { Toolbar, ToolbarSeparator } from "./toolbar";

const meta = {
  args: {
    "aria-label": "Text formatting",
    orientation: "horizontal",
  },
  argTypes: {
    orientation: {
      control: "inline-radio",
      options: ["horizontal", "vertical"],
    },
  },
  component: Toolbar,
  title: "Core/Toolbar",
} satisfies Meta<typeof Toolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Toolbar {...args}>
      <Button size="sm" variant="ghost">
        Bold
      </Button>
      <Button size="sm" variant="ghost">
        Italic
      </Button>
      <ToolbarSeparator />
      <Button size="sm" variant="ghost">
        Link
      </Button>
      <Button size="sm" variant="ghost">
        Code
      </Button>
    </Toolbar>
  ),
};

export const Vertical: Story = {
  args: {
    orientation: "vertical",
  },
  render: (args) => (
    <Toolbar {...args}>
      <Button size="sm" variant="ghost">
        Top
      </Button>
      <ToolbarSeparator orientation="horizontal" />
      <Button size="sm" variant="ghost">
        Bottom
      </Button>
    </Toolbar>
  ),
};

/**
 * The toolbar is one tab stop. The arrow keys, Home and End move between its
 * buttons (skipping the separator), and Tab back in returns to the button
 * that had focus last.
 */
export const KeyboardNavigation: Story = {
  play: async ({ canvas, userEvent }) => {
    const button = (name: string) => canvas.getByRole("button", { name });
    await userEvent.tab();
    await expect(button("Bold")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(button("Italic")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(button("Link")).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect(button("Code")).toHaveFocus();
    await userEvent.keyboard("{Home}");
    await expect(button("Bold")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(button("Code")).toHaveFocus();
    await expect(button("Code")).toHaveAttribute("tabindex", "0");
    await expect(button("Bold")).toHaveAttribute("tabindex", "-1");
    await userEvent.tab();
    await expect(button("Code")).not.toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(button("Code")).toHaveFocus();
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
