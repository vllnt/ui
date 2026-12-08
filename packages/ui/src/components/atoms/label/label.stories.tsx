import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Input } from "../input/input";

import { Label } from "./label";

const meta = {
  args: {
    children: "Label",
  },
  component: Label,
  title: "Utility/Label",
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * A click on the label focuses its input. On a double click, the label
 * cancels the second mousedown, so the browser does not select its text.
 */
export const FocusesItsControl: Story = {
  play: async ({ canvas, userEvent }) => {
    const label = canvas.getByText("Email");
    const input = canvas.getByRole("textbox", { name: "Email" });
    await userEvent.click(label);
    await expect(input).toHaveFocus();
    const mouseDowns: { detail: number; prevented: boolean }[] = [];
    const record = (event: MouseEvent): void => {
      mouseDowns.push({
        detail: event.detail,
        prevented: event.defaultPrevented,
      });
    };
    document.addEventListener("mousedown", record);
    await userEvent.dblClick(label);
    document.removeEventListener("mousedown", record);
    await expect(mouseDowns).toEqual([
      { detail: 1, prevented: false },
      { detail: 2, prevented: true },
    ]);
    await expect(input).toHaveFocus();
  },
  render: () => (
    <div className="grid w-64 gap-2">
      <Label htmlFor="label-story-email">Email</Label>
      <Input id="label-story-email" type="email" />
    </div>
  ),
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
