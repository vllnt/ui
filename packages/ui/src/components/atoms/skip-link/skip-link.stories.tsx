import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { SkipLink } from "./skip-link";

const meta = {
  args: {
    children: "Skip to content",
  },
  component: SkipLink,
  parameters: {
    docs: {
      description: {
        component:
          "Hidden until it has focus. Press Tab once in the canvas to see it.",
      },
    },
  },
  title: "Layout/SkipLink",
} satisfies Meta<typeof SkipLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const CustomTarget: Story = {
  args: {
    children: "Skip to the results",
    href: "#results",
  },
};

/** The custom skip link reveals itself on Tab and activates with Enter. */
export const SkipToResults: Story = {
  args: { ...CustomTarget.args },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole("link", { name: "Skip to the results" });
    await expect(link.getBoundingClientRect().width).toBeLessThanOrEqual(1);
    await pressStoryKey(userEvent, "Tab");
    await expect(link).toHaveFocus();
    await expect(link.getBoundingClientRect().width).toBeGreaterThan(1);
    await expect(link).toHaveAttribute("href", "#results");

    // Observe cancellation after React handles the click, then stop fragment
    // navigation from disconnecting the Vitest browser transport.
    let defaultPrevented: boolean | undefined;
    const interceptClick = (event: MouseEvent) => {
      if (event.target !== link) return;
      defaultPrevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("click", interceptClick);
    try {
      await pressStoryKey(userEvent, "Enter");
      await expect(defaultPrevented).toBe(false);
    } finally {
      document.removeEventListener("click", interceptClick);
    }
  },
  // The play reveals the skip link while Visual Diff would capture it.
  tags: ["visual-skip"],
};
