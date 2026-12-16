import { expect, spyOn } from "storybook/test";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { SiteThemeProvider } from "../site-frame/site-frame";

import { ThemeBar } from "./theme-bar";

import type { Meta, StoryObj } from "@storybook/react-vite";

const meta = {
  args: {
    label: "Theme",
    options: { dark: "Dark", light: "Light", system: "System" },
  },
  component: ThemeBar,
  decorators: [
    (Story) => (
      <SiteThemeProvider>
        <Story />
      </SiteThemeProvider>
    ),
  ],
  title: "Layout/ThemeBar",
} satisfies Meta<typeof ThemeBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OtherLanguage: Story = {
  args: {
    label: "Apparence",
    options: { dark: "Sombre", light: "Clair", system: "Système" },
  },
};

/** Select a different theme by keyboard, then request system mode by pointer. */
export const ChooseTheme: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const dark = await canvas.findByRole("radio", { name: "Dark" });
    // Storybook's next-themes adapter reports requests through the console.
    const report = spyOn(console, "log");
    try {
      await pressStoryKey(userEvent, "Tab");
      await expect(canvas.getByRole("radio", { name: "Light" })).toHaveFocus();
      report.mockClear();
      await pressStoryKey(userEvent, "ArrowRight");
      await expect(dark).toHaveFocus();
      await expect(report).toHaveBeenLastCalledWith(
        "[storybook] setTheme:",
        "dark",
      );

      report.mockClear();
      await pressStoryKey(userEvent, "Space");
      await expect(report).toHaveBeenLastCalledWith(
        "[storybook] setTheme:",
        "dark",
      );

      report.mockClear();
      await userEvent.click(canvas.getByRole("radio", { name: "System" }));
      await expect(report).toHaveBeenLastCalledWith(
        "[storybook] setTheme:",
        "system",
      );
    } finally {
      report.mockRestore();
    }
  },
  // The play changes focus while Visual Diff would capture it.
  tags: ["visual-skip"],
};
