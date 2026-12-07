import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

import { TextReveal } from "./text-reveal";

const meta = {
  args: {
    children: "Scroll to read this line word by word as it brightens.",
  },
  component: TextReveal,
  decorators: [withWrapper("bg-background p-8 text-2xl font-semibold")],
  title: "Effects/TextReveal",
} satisfies Meta<typeof TextReveal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Early words brighten first as the sentence scrolls through the viewport. */
export const RevealWordsOnScroll: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas }) => {
    const first = canvas.getByText("Scroll", { exact: true });
    const last = canvas.getByText("brightens.", { exact: true });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const originalColor = first.style.color;

    try {
      await expect(last.style.color).toBe(originalColor);
      first.scrollIntoView({ behavior: "instant", block: "center" });
      if (!reduced) {
        await waitFor(() => expect(first.style.color).not.toBe(originalColor));
      }
      await expect(last.style.color).toBe(originalColor);

      window.scrollTo({ behavior: "instant", top: document.documentElement.scrollHeight });
      await waitFor(() => expect(last.style.color).toBe(first.style.color));
      if (reduced) {
        await expect(first.style.color).toBe(originalColor);
      } else {
        await expect(last.style.color).not.toBe(originalColor);
      }
    } finally {
      window.scrollTo({ behavior: "instant", top: 0 });
    }
  },
  render: (args) => (
    <>
      <div aria-hidden="true" className="min-h-screen" />
      <TextReveal {...args} />
      <div aria-hidden="true" className="min-h-screen" />
    </>
  ),
  tags: ["visual-skip"],
};
