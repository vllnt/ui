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

function tokenColor(word: HTMLElement, token: "--foreground" | "--muted-foreground"): string {
  const sample = word.ownerDocument.createElement("span");
  // Normalize the token to the transition's color space for comparison.
  sample.style.color = `color-mix(in oklab, oklch(var(${token})) 100%, transparent)`;
  word.after(sample);
  const color = getComputedStyle(sample).color;
  sample.remove();
  return color;
}

/** Early words brighten first as the sentence scrolls through the viewport. */
export const RevealWordsOnScroll: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  parameters: { storyGate: { motion: true } },
  play: async ({ canvas }) => {
    const first = canvas.getByText("Scroll", { exact: true });
    const last = canvas.getByText("brightens.", { exact: true });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const foreground = tokenColor(first, "--foreground");
    const muted = tokenColor(first, "--muted-foreground");
    const startingColor = reduced ? foreground : muted;
    const colorOf = (word: HTMLElement) => getComputedStyle(word).color;

    try {
      await expect(colorOf(first)).toBe(startingColor);
      await expect(colorOf(last)).toBe(startingColor);
      first.scrollIntoView({ behavior: "instant", block: "center" });
      await waitFor(() => expect(colorOf(first)).toBe(foreground));
      await expect(colorOf(last)).toBe(startingColor);

      window.scrollTo({ behavior: "instant", top: document.documentElement.scrollHeight });
      await waitFor(() => expect(colorOf(last)).toBe(foreground));
      await expect(colorOf(first)).toBe(foreground);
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
