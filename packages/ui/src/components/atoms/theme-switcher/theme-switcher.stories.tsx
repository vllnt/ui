import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { THEME_PRESET_STORAGE_KEY } from "../../../lib/theme-presets";

import { ThemeSwitcher } from "./theme-switcher";

const meta = {
  component: ThemeSwitcher,
  parameters: {
    layout: "centered",
  },
  title: "Utility/ThemeSwitcher",
} satisfies Meta<typeof ThemeSwitcher>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Moves through the presets with the arrow keys: each key checks the next
 * swatch, moves focus to it and applies its preset to the document. The
 * story puts the page's preset back afterwards.
 */
export const ArrowKeys: Story = {
  beforeEach: () => {
    const root = document.documentElement;
    const theme = root.dataset.theme;
    const stored = localStorage.getItem(THEME_PRESET_STORAGE_KEY);
    return () => {
      if (theme === undefined) delete root.dataset.theme;
      else root.dataset.theme = theme;
      if (stored === null) localStorage.removeItem(THEME_PRESET_STORAGE_KEY);
      else localStorage.setItem(THEME_PRESET_STORAGE_KEY, stored);
    };
  },
  play: async ({ canvas, userEvent }) => {
    const swatch = (name: string) => canvas.getByRole("radio", { name });
    await userEvent.tab();
    await expect(swatch("Default")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(swatch("Matrix")).toHaveFocus();
    await expect(swatch("Matrix")).toBeChecked();
    await expect(swatch("Default")).not.toBeChecked();
    await expect(document.documentElement).toHaveAttribute(
      "data-theme",
      "matrix",
    );
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    await expect(swatch("Aura")).toHaveFocus();
    await expect(swatch("Aura")).toBeChecked();
    await expect(document.documentElement).toHaveAttribute(
      "data-theme",
      "aura",
    );
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
