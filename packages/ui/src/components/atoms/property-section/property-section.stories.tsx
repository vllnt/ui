import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { type PropertyEntry, PropertySection } from "./property-section";

const ENTRIES: PropertyEntry[] = [
  { id: "x", label: "X", value: "120" },
  { id: "y", label: "Y", value: "80" },
  { id: "w", label: "Width", value: "240" },
  { id: "h", label: "Height", value: "120" },
];

const meta = {
  args: { entries: ENTRIES, title: "Layout" },
  component: PropertySection,
  decorators: [withWrapper("w-72")],
  title: "Canvas/PropertySection",
} satisfies Meta<typeof PropertySection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithSublabels: Story = {
  args: {
    entries: ENTRIES.map((entry) => ({ ...entry, sublabel: "px" })),
  },
};

export const Collapsible: Story = { args: { collapsible: true } };
export const Untitled: Story = { args: { title: undefined } };

/**
 * A collapsible section starts open. Folds it, then opens it again. It ends
 * with the section open and its values shown.
 */
export const Demo: Story = {
  args: { collapsible: true },
  parameters: { demo: { durationMs: 5500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const [section] = canvas.getAllByRole("group");
    if (!section) throw new Error("PropertySection renders no details group");
    await expect(section).toHaveAttribute("open");
    await expect(within(section).getByText("240")).toBeVisible();
    await demo.click(within(section).getByText("Layout"));
    await expect(section).not.toHaveAttribute("open");
    await expect(within(section).getByText("240")).not.toBeVisible();
    await demo.wait(600);
    await demo.click(within(section).getByText("Layout"));
    await expect(section).toHaveAttribute("open");
    await expect(within(section).getByText("Width")).toBeVisible();
    await expect(within(section).getByText("240")).toBeVisible();
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
