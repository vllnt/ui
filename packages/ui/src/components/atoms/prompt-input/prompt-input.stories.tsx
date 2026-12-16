import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { demoPlay } from "../../../../.storybook/demo";

import { PromptInput } from "./prompt-input";

const meta = {
  args: {
    placeholder: "Ask anything…",
  },
  component: PromptInput,
  title: "AI/PromptInput",
} satisfies Meta<typeof PromptInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = { args: { isLoading: true, value: "Generating a response" } };

export const WithToolbar: Story = {
  args: {
    toolbar: (
      <button
        className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground"
        type="button"
      >
        Attach
      </button>
    ),
  },
};

export const Disabled: Story = { args: { disabled: true, value: "Read-only prompt" } };

function SentPrompts() {
  const [sent, setSent] = React.useState<string[]>([]);
  return (
    <div className="flex w-96 flex-col gap-3">
      <ul aria-label="Sent prompts" className="flex flex-col gap-2">
        {sent.map((text) => (
          <li className="self-end rounded-lg bg-muted px-3 py-2 text-sm" key={text}>
            {text}
          </li>
        ))}
      </ul>
      <PromptInput
        onSubmit={(text) => {
          setSent((previous) => [...previous, text]);
        }}
        placeholder="Ask anything…"
      />
    </div>
  );
}

/**
 * Types a request; Send turns on, and the prompt posts above the field. It
 * ends with the prompt sent and the field empty.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7500 } },
  play: demoPlay(async (demo, { canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Ask anything…" });
    const send = canvas.getByRole("button", { name: "Send" });
    await expect(send).toBeDisabled();
    await demo.type(field, "Summarize this thread");
    await expect(send).toBeEnabled();
    await demo.click(send);
    const sent = canvas.getByRole("list", { name: "Sent prompts" });
    await expect(sent).toHaveTextContent("Summarize this thread");
    await expect(field).toHaveValue("");
  }),
  render: () => <SentPrompts />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
