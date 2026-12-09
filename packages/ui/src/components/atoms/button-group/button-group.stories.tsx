import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Button } from "../button/button";
import { ButtonGroup } from "./button-group";

const meta = {
  args: {
    orientation: "horizontal",
  },
  argTypes: {
    orientation: {
      control: "inline-radio",
      options: ["horizontal", "vertical"],
    },
  },
  component: ButtonGroup,
  title: "Form/ButtonGroup",
} satisfies Meta<typeof ButtonGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <ButtonGroup {...args}>
      <Button variant="outline">Left</Button>
      <Button variant="outline">Center</Button>
      <Button variant="outline">Right</Button>
    </ButtonGroup>
  ),
};

export const Vertical: Story = {
  args: {
    orientation: "vertical",
  },
  render: (args) => (
    <ButtonGroup {...args}>
      <Button variant="outline">Top</Button>
      <Button variant="outline">Middle</Button>
      <Button variant="outline">Bottom</Button>
    </ButtonGroup>
  ),
};

/**
 * Tab walks the buttons in order, and the focused one sits above its
 * neighbours (z-index 10) so its focus ring is not clipped by the shared
 * borders. A click reaches the group's own `onClick`.
 */
export const KeyboardOrder: Story = {
  args: { onClick: fn() },
  play: async ({ args, canvas, userEvent }) => {
    const group = canvas.getByRole("group");
    const buttons = ["Left", "Center", "Right"].map((name) =>
      canvas.getByRole("button", { name }),
    );
    for (const button of buttons) {
      await userEvent.tab();
      await expect(button).toHaveFocus();
      for (const other of buttons) {
        await expect(getComputedStyle(other).zIndex).toBe(
          other === button ? "10" : "auto",
        );
      }
    }
    await userEvent.click(buttons[1] ?? group);
    await expect(args.onClick).toHaveBeenCalledOnce();
    await expect(args.onClick).toHaveBeenCalledWith(
      expect.objectContaining({ target: buttons[1] }),
    );
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const center = canvas.getByRole("button", { name: "Center" });
    const right = canvas.getByRole("button", { name: "Right" });
    await expect(canvas.getByRole("button", { name: "Left" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await demo.click(center);
    await expect(center).toHaveAttribute("aria-pressed", "true");
    await demo.click(right);
    await expect(center).toHaveAttribute("aria-pressed", "false");
    await expect(right).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByText("Alignment: Right")).toBeVisible();
  }),
  render: function Render() {
    const [alignment, setAlignment] = useState("Left");
    return (
      <div className="flex flex-col items-start gap-2">
        <ButtonGroup aria-label="Text alignment">
          {["Left", "Center", "Right"].map((option) => (
            <Button
              aria-pressed={alignment === option}
              key={option}
              onClick={() => setAlignment(option)}
              variant={alignment === option ? "secondary" : "outline"}
            >
              {option}
            </Button>
          ))}
        </ButtonGroup>
        <p aria-live="polite" className="text-sm">
          Alignment: {alignment}
        </p>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
