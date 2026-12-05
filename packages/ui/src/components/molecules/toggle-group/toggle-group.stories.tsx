import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { ToggleGroup, ToggleGroupItem } from "./toggle-group";

const meta = {
  args: {
    type: "single",
  },
  component: ToggleGroup,
  title: "Core/ToggleGroup",
} satisfies Meta<typeof ToggleGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <ToggleGroup {...args}>
      <ToggleGroupItem value="bold">B</ToggleGroupItem>
      <ToggleGroupItem value="italic">I</ToggleGroupItem>
      <ToggleGroupItem value="underline">U</ToggleGroupItem>
    </ToggleGroup>
  ),
};

/** The group and its items add no classes; each draws only its `className`. */
export const Unstyled: Story = {
  args: { className: "flex gap-2", variant: "unstyled" },
  render: (args) => (
    <ToggleGroup {...args}>
      {["Easy", "Medium", "Hard"].map((label) => (
        <ToggleGroupItem
          className="rounded-sm border border-border px-3 py-1 text-foreground data-[state=on]:bg-accent data-[state=on]:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
          key={label}
          value={label.toLowerCase()}
        >
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  ),
};

/** Picks B, then I, then U: one at a time. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    for (const name of ["B", "I", "U"]) {
      await demo.click(canvas.getByRole("radio", { name }));
    }
    await expect(canvas.getByRole("radio", { name: "U" })).toBeChecked();
    await expect(canvas.getByRole("radio", { name: "B" })).not.toBeChecked();
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
