import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Sparkles } from "lucide-react";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Badge } from "../../atoms/badge/badge";
import { AIMessageBubble } from "../ai-message-bubble/ai-message-bubble";
import { AIChatInput } from "./ai-chat-input";

const meta = {
  component: AIChatInput,
  title: "AI/ChatInput",
} satisfies Meta<typeof AIChatInput>;

export default meta;
type Story = StoryObj<typeof meta>;

function DefaultChatInputDemo() {
  const [value, setValue] = React.useState(
    "Draft a release note for the latest accessibility fixes.",
  );

  return (
    <div className="max-w-2xl">
      <AIChatInput
        helperText="Shift + Enter adds a new line"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        onValueChange={setValue}
        status="2 files attached"
        toolbar={<Badge variant="secondary">Repo context</Badge>}
        value={value}
      />
    </div>
  );
}

export const Default: Story = {
  render: () => <DefaultChatInputDemo />,
};

export const Submitting: Story = {
  render: () => (
    <div className="max-w-2xl">
      <AIChatInput
        helperText="The assistant is generating a response"
        isSubmitting={true}
        status="Streaming to workspace"
        submitLabel="Sending"
        toolbar={
          <Badge className="gap-1" variant="secondary">
            <Sparkles className="size-3" />
            Deep research mode
          </Badge>
        }
        value="Compare these two migration plans and recommend the safer option."
      />
    </div>
  ),
};

function ChatInputDemo() {
  const [value, setValue] = React.useState("");
  const [sent, setSent] = React.useState<string[]>([]);
  return (
    <div className="max-w-2xl space-y-3">
      {sent.map((message) => (
        <AIMessageBubble author="You" key={message} messageRole="user">
          {message}
        </AIMessageBubble>
      ))}
      <AIChatInput
        helperText="Shift + Enter adds a new line"
        onSubmit={(event) => {
          event.preventDefault();
          setSent((current) => [...current, value.trim()]);
          setValue("");
        }}
        onValueChange={setValue}
        toolbar={<Badge variant="secondary">Repo context</Badge>}
        value={value}
      />
    </div>
  );
}

/**
 * Types a request and sends it. It ends with the request shown as a
 * message and the field empty again.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 8500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Chat message" });
    const send = canvas.getByRole("button", { name: "Send" });
    await expect(send).toBeDisabled();
    await demo.type(field, "Summarize the open review comments");
    await expect(send).toBeEnabled();
    await demo.click(send);
    await expect(canvas.getByText("Summarize the open review comments")).toBeVisible();
    await expect(field).toHaveValue("");
  }),
  render: () => <ChatInputDemo />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
