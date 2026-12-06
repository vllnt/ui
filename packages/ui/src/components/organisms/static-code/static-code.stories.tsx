import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { StaticCode } from "./static-code";

const meta = {
  args: {
    code: `function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet("World"));`,
    language: "typescript",
  },
  component: StaticCode,
  title: "Content/StaticCode",
} satisfies Meta<typeof StaticCode>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * The copy button copies the code: its name turns to "Copied", and back to
 * "Copy code" about two seconds later.
 */
export const CopyCode: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Copy code" }));
    await expect(
      await canvas.findByRole("button", { name: "Copied" }),
    ).toBeVisible();
    await waitFor(
      () =>
        expect(canvas.getByRole("button", { name: "Copy code" })).toBeVisible(),
      { timeout: 4000 },
    );
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
