import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { FloatingNavbar } from "./floating-navbar";

const meta = {
  component: FloatingNavbar,
  title: "Effects/FloatingNavbar",
} satisfies Meta<typeof FloatingNavbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <FloatingNavbar>
      <a href="#home">Home</a>
      <a href="#about">About</a>
      <a href="#contact">Contact</a>
    </FloatingNavbar>
  ),
};

/** The nav hides on a downward scroll only when motion is enabled. */
export const ScrollVisibility: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas }) => {
    const nav = canvas.getByRole("navigation");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    try {
      await expect(nav.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
      window.scrollTo({ behavior: "instant", top: 200 });
      await waitFor(() => expect(window.scrollY).toBe(200));
      // Let the scroll handler and any React update run before checking the
      // reduced-motion path, which should stay at its original position.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      if (reduced) {
        await expect(nav.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
      } else {
        await waitFor(() =>
          expect(nav.getBoundingClientRect().bottom).toBeLessThan(0),
        );
      }
      window.scrollTo({ behavior: "instant", top: 100 });
      await waitFor(() => expect(window.scrollY).toBe(100));
      await waitFor(() =>
        expect(nav.getBoundingClientRect().top).toBeGreaterThanOrEqual(0),
      );
    } finally {
      window.scrollTo({ behavior: "instant", top: 0 });
    }
  },
  render: (args, context) => (
    <div className="min-h-[200vh]">{Default.render?.(args, context)}</div>
  ),
  // The play scrolls the page while Visual Diff would capture it.
  tags: ["visual-skip"],
};
