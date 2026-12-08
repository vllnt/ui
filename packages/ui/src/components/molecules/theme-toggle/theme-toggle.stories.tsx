import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, spyOn, within } from "storybook/test";

import { ThemeToggle } from "./theme-toggle";

const meta = {
  args: {
    dict: {
      theme: {
        dark: "Dark",
        light: "Light",
        system: "System",
        toggle_theme: "Toggle theme",
      },
    },
  },
  component: ThemeToggle,
  title: "Utility/ThemeToggle",
} satisfies Meta<typeof ThemeToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The theme menu can be opened and dismissed, and sends the chosen theme. */
export const ChooseTheme: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const trigger = await canvas.findByRole("button", {
      expanded: false,
      name: "Toggle theme",
    });
    const body = within(trigger.ownerDocument.body);
    const report = spyOn(console, "log");
    try {
      trigger.focus();
      await userEvent.keyboard("{Enter}");
      const menu = await body.findByRole("menu");
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      report.mockClear();
      await userEvent.click(within(menu).getByRole("menuitem", { name: /Dark/ }));
      await expect(report).toHaveBeenCalledTimes(1);
      await expect(report).toHaveBeenCalledWith("[storybook] setTheme:", "dark");
      await userEvent.keyboard("{Escape}");
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
    } finally {
      report.mockRestore();
    }
  },
  tags: ["visual-skip"],
};
