// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";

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
