import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { AnimatedTooltip } from "./animated-tooltip";

const meta = {
  args: {
    children: (
      <button
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        type="button"
      >
        Hover me
      </button>
    ),
    content: "Tooltip content",
  },
  component: AnimatedTooltip,
  decorators: [withWrapper("flex min-h-40 items-center justify-center p-10")],
  title: "Effects/AnimatedTooltip",
} satisfies Meta<typeof AnimatedTooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Bottom: Story = { args: { side: "bottom" } };

const FORMATTING = [
  { hint: "Bold (Ctrl+B)", label: "Bold" },
  { hint: "Italic (Ctrl+I)", label: "Italic" },
  { hint: "Insert link (Ctrl+K)", label: "Link" },
];

/**
 * Points at each formatting button in turn: each shows its tooltip and the
 * previous one hides. It ends on the link tooltip.
 */
export const Demo: Story = {
  args: { children: null, content: null },
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    for (const { hint, label } of FORMATTING) {
      await demo.hover(canvas.getByRole("button", { name: label }));
      await expect(await canvas.findByRole("tooltip")).toHaveTextContent(hint);
      await expect(canvas.getAllByRole("tooltip")).toHaveLength(1);
    }
  }),
  render: () => (
    <div className="flex gap-2">
      {FORMATTING.map(({ hint, label }) => (
        <AnimatedTooltip content={hint} key={label}>
          <button
            className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
            type="button"
          >
            {label}
          </button>
        </AnimatedTooltip>
      ))}
    </div>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
