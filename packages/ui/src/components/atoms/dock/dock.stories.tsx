import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Dock, DockIcon } from "./dock";

const meta = {
  component: Dock,
  title: "Effects/Dock",
} satisfies Meta<typeof Dock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Dock>
      <DockIcon>A</DockIcon>
      <DockIcon>B</DockIcon>
      <DockIcon>C</DockIcon>
      <DockIcon>D</DockIcon>
    </Dock>
  ),
};

/**
 * Moves the pointer onto the first icon. With reduced motion every icon stays
 * at rest size. Otherwise the icon under the pointer grows most, the far one
 * not at all, and all return to rest when the pointer leaves the dock.
 */
export const PointerMagnify: Story = {
  play: async ({ canvas, userEvent }) => {
    const icons = ["A", "B", "C", "D"].map((name) => canvas.getByText(name));
    const [first, , , last] = icons;
    if (!first || !last) throw new Error("Dock icons missing");
    const { height, left, top, width } = first.getBoundingClientRect();
    await userEvent.pointer({
      coords: { clientX: left + width / 2, clientY: top + height / 2 },
      target: first,
    });
    // The transform is written on the next animation frame.
    await new Promise(requestAnimationFrame);
    // The story gate runs with reduced motion, so it checks only the
    // scale(1) path; the grow and leave checks run when motion is on.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      for (const icon of icons)
        await expect(icon.style.transform).toBe("scale(1)");
      return;
    }
    await expect(first.style.transform).toBe("scale(1.5)");
    await expect(last.style.transform).toBe("scale(1)");
    await userEvent.unhover(first);
    await new Promise(requestAnimationFrame);
    for (const icon of icons)
      await expect(icon.style.transform).toBe("scale(1)");
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
