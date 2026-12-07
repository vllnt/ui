import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, spyOn, waitFor } from "storybook/test";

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
 * The copy button copies the code: the clipboard gets the exact code string,
 * and the button's name turns to "Copied", then back to "Copy code" about two
 * seconds later. A spy stands in for `navigator.clipboard.writeText` during the
 * story, so the real clipboard stays untouched, and is removed afterwards.
 * Over plain http on a non-loopback host, browsers hide `navigator.clipboard`,
 * so the story defines a stub clipboard there instead and removes it after.
 */
export const CopyCode: Story = {
  beforeEach: () => {
    const clipboard: Clipboard | undefined = navigator.clipboard;
    if (clipboard === undefined) {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: fn().mockResolvedValue(undefined) },
      });
      return () => {
        Reflect.deleteProperty(navigator, "clipboard");
      };
    }
    const writeText = spyOn(clipboard, "writeText");
    writeText.mockResolvedValue();
    return () => {
      writeText.mockRestore();
    };
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Copy code" }));
    await expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
    await expect(navigator.clipboard.writeText).toHaveBeenCalledWith(args.code);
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
