import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, spyOn, within } from "storybook/test";

import { demoPlay, entered } from "../../../../.storybook/demo";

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

/** Reveal the appearance choices in the theme menu. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 3500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const trigger = await canvas.findByRole("button", {
      expanded: false,
      name: "Toggle theme",
    });
    await demo.hover(trigger);
    const menu = await entered(
      await within(trigger.ownerDocument.body).findByRole("menu"),
    );
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(
      within(menu).getByRole("menuitem", { name: /System/ }),
    ).toBeVisible();
  }),
  render: (args) => (
    <div className="flex justify-center">
      <ThemeToggle {...args} />
    </div>
  ),
  tags: ["demo", "visual-skip"],
};
