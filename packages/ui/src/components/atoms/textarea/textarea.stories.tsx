// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { Label } from "../label/label";
import { Textarea } from "./textarea";

const meta = {
  component: Textarea,
  title: "Core/Textarea",
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="grid w-80 gap-2">
      <Label htmlFor="textarea-message">Message</Label>
      <Textarea id="textarea-message" placeholder="Type your message" {...args} />
    </div>
  ),
};

const MESSAGE_LIMIT = 80;

function CountedMessage() {
  const [value, setValue] = React.useState("");
  return (
    <div className="grid w-80 gap-2">
      <Label htmlFor="textarea-demo-message">Message</Label>
      <Textarea
        aria-describedby="textarea-demo-count"
        id="textarea-demo-message"
        maxLength={MESSAGE_LIMIT}
        onChange={(event) => {
          setValue(event.target.value);
        }}
        placeholder="Type your message"
        value={value}
      />
      <p className="text-right text-xs text-muted-foreground" id="textarea-demo-count">
        {value.length} / {MESSAGE_LIMIT}
      </p>
    </div>
  );
}

/**
 * Types a short message; the character count follows. It ends with the
 * message in the field.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const message = canvas.getByRole("textbox", { name: "Message" });
    await expect(canvas.getByText("0 / 80")).toBeVisible();
    await demo.type(message, "Ship the beta on Friday.");
    await expect(message).toHaveValue("Ship the beta on Friday.");
    await expect(canvas.getByText("24 / 80")).toBeVisible();
  }),
  render: () => <CountedMessage />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
