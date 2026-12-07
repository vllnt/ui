import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";

import { SiteFrame } from "./site-frame";

const meta = {
  args: {
    children: (
      <>
        <header className="border-b border-border p-4 text-sm">Header</header>
        <main className="p-4 text-sm" id="main">
          The page. Press Tab once to see the skip link above the header.
        </main>
      </>
    ),
    skipLabel: "Skip to content",
  },
  component: SiteFrame,
  title: "Layout/SiteFrame",
} satisfies Meta<typeof SiteFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The frame puts the skip link before header navigation. */
export const SkipHeader: Story = {
  args: {
    children: (
      <>
        <header>
          <a href="#main">Home</a>
        </header>
        <main id="main" tabIndex={-1}>
          <a href="#main">Read the guide</a>
        </main>
      </>
    ),
  },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const skip = canvas.getByRole("link", { name: "Skip to content" });
    await pressStoryKey(userEvent, "Tab");
    await expect(skip).toHaveFocus();
    await expect(skip).toHaveAttribute("href", "#main");
    await pressStoryKey(userEvent, "Tab");
    await expect(canvas.getByRole("link", { name: "Home" })).toHaveFocus();
    await pressStoryKey(userEvent, "Tab");
    await expect(
      canvas.getByRole("link", { name: "Read the guide" }),
    ).toHaveFocus();
  },
  // The play moves focus while Visual Diff would capture it.
  tags: ["visual-skip"],
};
