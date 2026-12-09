import type { Meta, StoryObj } from "@storybook/react-vite";
import { useId, useState } from "react";
import { expect } from "storybook/test";

import { Search } from "lucide-react";

import { demoPlay } from "../../../../.storybook/demo";

import { Button } from "../button/button";
import { Label } from "../label/label";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./input-group";

const meta = {
  component: InputGroup,
  title: "Form/InputGroup",
} satisfies Meta<typeof InputGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LeadingIcon: Story = {
  render: () => (
    <InputGroup className="w-72">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput placeholder="Search..." />
    </InputGroup>
  ),
};

export const TrailingText: Story = {
  render: () => (
    <InputGroup className="w-72">
      <InputGroupInput placeholder="0.00" />
      <InputGroupAddon align="trailing">USD</InputGroupAddon>
    </InputGroup>
  ),
};

export const PrefixText: Story = {
  render: () => (
    <InputGroup className="w-72">
      <InputGroupAddon>https://</InputGroupAddon>
      <InputGroupInput placeholder="example.com" />
    </InputGroup>
  ),
};

/**
 * Tab reaches the input and typing fills it. The whole group shows the focus
 * ring while the input inside it has focus, and drops it when focus leaves.
 */
export const TypeAndFocus: Story = {
  play: async ({ canvas, userEvent }) => {
    const group = canvas.getByRole("group");
    const input = canvas.getByRole("textbox");
    await expect(getComputedStyle(group).boxShadow).toBe("none");
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await expect(getComputedStyle(group).boxShadow).not.toBe("none");
    await userEvent.type(input, "tabs");
    await expect(input).toHaveValue("tabs");
    await userEvent.tab();
    await expect(input).not.toHaveFocus();
    await expect(getComputedStyle(group).boxShadow).toBe("none");
  },
  render: LeadingIcon.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

/** Reveals the value with a trailing action in the input group. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 3900 } },
  play: demoPlay(async (demo, { canvas }) => {
    const password = canvas.getByLabelText("Example password");
    await expect(password).toHaveAttribute("type", "password");
    await demo.click(canvas.getByRole("button", { name: "Show" }));
    await expect(password).toHaveAttribute("type", "text");
    await expect(password).toHaveValue("orchard-2048");
    await expect(canvas.getByRole("button", { name: "Hide" })).toBeVisible();
  }),
  render: function Render() {
    const [visible, setVisible] = useState(false);
    const id = useId();
    return (
      <div className="flex w-72 max-w-full flex-col gap-2">
        <Label htmlFor={id}>Example password</Label>
        <InputGroup>
          <InputGroupInput
            id={id}
            readOnly
            type={visible ? "text" : "password"}
            value="orchard-2048"
          />
          <InputGroupAddon align="trailing" className="pr-1">
            <Button
              onClick={() => setVisible((value) => !value)}
              size="sm"
              type="button"
              variant="ghost"
            >
              {visible ? "Hide" : "Show"}
            </Button>
          </InputGroupAddon>
        </InputGroup>
      </div>
    );
  },
  tags: ["demo", "visual-skip"],
};
