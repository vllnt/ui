import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  THEME_CUSTOM_CSS_STORAGE_KEY,
  THEME_CUSTOM_STYLE_ID,
  THEME_PRESET_STORAGE_KEY,
} from "../../../lib/theme-presets";
import { setThemePreset, useThemePreset } from "../../../lib/use-theme-preset";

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

function resetPreset() {
  const root = document.documentElement;
  const theme = root.dataset.theme;
  const customStyle = document.getElementById(THEME_CUSTOM_STYLE_ID);
  const stored = new Map<string, string | null>();
  try {
    for (const key of [THEME_PRESET_STORAGE_KEY, THEME_CUSTOM_CSS_STORAGE_KEY]) {
      stored.set(key, localStorage.getItem(key));
    }
  } catch {
    // The iframe may lack storage access.
  }

  setThemePreset("default");
  return () => {
    if (theme === undefined) delete root.dataset.theme;
    else root.dataset.theme = theme;
    if (customStyle) document.head.append(customStyle);
    for (const [key, value] of stored) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  };
}

/**
 * Moves through the presets with the arrow keys: each key checks the next
 * swatch, moves focus to it and applies its preset to the document. The
 * story puts the page's preset back afterwards.
 */
export const ArrowKeys: Story = {
  beforeEach: resetPreset,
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

function PresetPreview() {
  const { preset, presets } = useThemePreset();
  const label = presets.find(({ name }) => name === preset)?.label ?? "Custom";

  return (
    <div className="grid max-w-full gap-3">
      <ThemeSwitcher className="flex-wrap" />
      <p role="status">Preset: {label}</p>
    </div>
  );
}

/** Preview two presets and see which one is active. */
export const Demo: Story = {
  beforeEach: resetPreset,
  parameters: { demo: { durationMs: 4400 }, layout: "padded" },
  play: demoPlay(async (demo, { canvas }) => {
    const matrix = canvas.getByRole("radio", { name: "Matrix" });
    await demo.click(matrix);
    await expect(matrix).toBeChecked();

    const aura = canvas.getByRole("radio", { name: "Aura" });
    await demo.click(aura);
    await expect(aura).toBeChecked();
    await expect(canvas.getByText("Preset: Aura")).toBeVisible();
  }),
  render: () => <PresetPreview />,
  tags: ["demo", "visual-skip"],
};
