import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { ScrollProgress } from "./scroll-progress";

const meta = {
  component: ScrollProgress,
  decorators: [
    (Story) => (
      <div className="h-[200vh]">
        <Story />
        <p className="p-12">Scroll the page to grow the bar.</p>
      </div>
    ),
  ],
  title: "Effects/ScrollProgress",
} satisfies Meta<typeof ScrollProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Scrolling to the middle, bottom and top updates the announced progress. */
export const TrackReadingProgress: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("progressbar", { name: "Reading progress" });
    const { clientHeight, scrollHeight } = document.documentElement;
    const scrollRange = scrollHeight - clientHeight;
    await expect(scrollRange).toBeGreaterThan(0);
    try {
      await expect(bar).toHaveAttribute("aria-valuenow", "0");
      window.scrollTo({ behavior: "instant", top: scrollRange / 2 });
      await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "50"));
      window.scrollTo({ behavior: "instant", top: scrollRange });
      await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "100"));
      window.scrollTo({ behavior: "instant", top: 0 });
      await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "0"));
    } finally {
      window.scrollTo({ behavior: "instant", top: 0 });
    }
  },
  // The play scrolls the page while Visual Diff would capture it.
  tags: ["visual-skip"],
};
