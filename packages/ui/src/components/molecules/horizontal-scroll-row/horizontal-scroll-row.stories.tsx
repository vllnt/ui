// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";
import { pressRealKey } from "../../../../.storybook/real-key";

import { HorizontalScrollRow } from "./horizontal-scroll-row";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    children: (
      <>
        {["Intro", "Layout", "Forms", "Motion", "Data"].map((topic) => (
          <div
            className="w-40 shrink-0 rounded-lg border bg-card p-4 text-sm text-card-foreground"
            key={topic}
          >
            {topic}
          </div>
        ))}
      </>
    ),
    description: "Pick a topic to continue.",
    title: "Lessons",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: HorizontalScrollRow,
  title: "Navigation/HorizontalScrollRow",
} satisfies Meta<typeof HorizontalScrollRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

/**
 * In a row narrower than its cards (buttons here, so the row has keyboard
 * access), "Scroll left" starts disabled. "Scroll right" moves the row and
 * enables it; scrolling back to the start disables it again.
 */
export const ScrollButtons: Story = {
  args: {
    children: (
      <>
        {["Intro", "Layout", "Forms", "Motion", "Data"].map((topic) => (
          <button
            className="w-40 shrink-0 rounded-lg border bg-card p-4 text-left text-sm text-card-foreground"
            key={topic}
            type="button"
          >
            {topic}
          </button>
        ))}
      </>
    ),
  },
  decorators: [withWrapper("w-80")],
  play: async ({ canvas, userEvent }) => {
    const left = canvas.getByRole("button", { name: "Scroll left" });
    const right = canvas.getByRole("button", { name: "Scroll right" });
    const row = canvas.getByText("Intro").parentElement;
    await expect(left).toBeDisabled();
    await expect(right).toBeEnabled();
    await userEvent.click(right);
    await waitFor(() => expect(left).toBeEnabled());
    await expect(row?.scrollLeft).toBeGreaterThan(0);
    await userEvent.click(left);
    await waitFor(() => expect(left).toBeDisabled());
    await expect(row?.scrollLeft).toBe(0);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

/**
 * A row narrower than its cards, where the cards are plain `<div>`s with no
 * keyboard access of their own. The scroll area is a named, focusable region,
 * so keyboard users can still reach every card.
 */
export const Overflowing: Story = {
  decorators: [withWrapper("w-80")],
};

/**
 * Focus the scroll area and press the right arrow key: the browser scrolls
 * the row. The scroll check needs a real key press, so it runs in the story
 * gate only; a script cannot press one in the published Storybook.
 */
export const KeyboardScroll: Story = {
  decorators: [withWrapper("w-80")],
  play: async ({ canvas }) => {
    const region = canvas.getByRole("region", { name: "Lessons, scrollable" });
    region.focus();
    await expect(region).toHaveFocus();
    await expect(region.scrollLeft).toBe(0);
    if (!(await pressRealKey("ArrowRight"))) return;
    await waitFor(() => expect(region.scrollLeft).toBeGreaterThan(0));
  },
  // Its play function scrolls the row on load: the visual diff would capture
  // it mid-play. `Overflowing` covers the same layout at rest.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  args: {
    children: ["Planning", "Drafting", "Editing"].map((stage) => (
      <div
        className="w-56 shrink-0 snap-start rounded-lg border bg-card p-4 text-card-foreground"
        key={stage}
      >
        {stage}
      </div>
    )),
    description: undefined,
    title: "Writing guides",
  },
  decorators: [withWrapper("w-60")],
  parameters: { demo: { durationMs: 4500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const row = canvas.getByRole("region", {
      name: "Writing guides, scrollable",
    });
    const right = await canvas.findByRole("button", { name: "Scroll right" });
    const left = canvas.getByRole("button", { name: "Scroll left" });
    const drafting = canvas.getByText("Drafting");
    await expect(left).toBeDisabled();
    await expect(row.scrollLeft).toBe(0);

    await demo.click(right);
    await waitFor(() =>
      expect(drafting.getBoundingClientRect().left).toBeCloseTo(
        row.getBoundingClientRect().left,
        0,
      ),
    );
    await expect(left).toBeEnabled();

    await demo.click(right);
    await waitFor(() => expect(right).toBeDisabled());
    await expect(
      row.scrollWidth - row.clientWidth - row.scrollLeft,
    ).toBeLessThanOrEqual(1);
  }),
  tags: ["demo", "visual-skip"],
};
