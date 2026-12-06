import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";

import {
  ConversationEmpty,
  ConversationHeader,
  ConversationLoading,
  ConversationMessages,
  ConversationScrollButton,
  ConversationSuggestions,
  ConversationThread,
  ConversationTitle,
  type ConversationMessage,
} from "./conversation-thread";

const sampleMessages: ConversationMessage[] = [
  {
    id: "user-1",
    role: "user",
    content: "Summarize the UI PR stack and call out blockers.",
  },
  {
    id: "assistant-1",
    role: "assistant",
    content:
      "I reconciled the stacked branches against main and queued the next merge in order.",
    thinking:
      "Check the PR states, confirm quality gates, then merge only the clean branches.",
    toolCalls: [
      {
        id: "tool-1",
        name: "gh_pr_checks",
        input: { pr: 149 },
      },
    ],
  },
];

const meta = {
  args: {
    messages: sampleMessages,
  },
  component: ConversationThread,
  title: "AI/ConversationThread",
} satisfies Meta<typeof ConversationThread>;

export default meta;
type Story = StoryObj<typeof meta>;

function DefaultConversation() {
  return (
    <ConversationThread messages={sampleMessages}>
      <ConversationHeader>
        <ConversationTitle>Workspace assistant</ConversationTitle>
      </ConversationHeader>
      <ConversationMessages>
        <ConversationEmpty />
        <ConversationScrollButton />
        <ConversationLoading />
      </ConversationMessages>
    </ConversationThread>
  );
}

export const Default: Story = {
  render: () => <DefaultConversation />,
};

export const EmptyState: Story = {
  render: () => (
    <ConversationThread messages={[]}>
      <ConversationHeader>
        <ConversationTitle>Workspace assistant</ConversationTitle>
      </ConversationHeader>
      <ConversationMessages>
        <ConversationEmpty>
          <p className="text-sm text-muted-foreground">Start a conversation</p>
          <ConversationSuggestions
            suggestions={[
              "Review the failing CI job",
              "Compare these design options",
              "Write the release note",
            ]}
          />
        </ConversationEmpty>
      </ConversationMessages>
    </ConversationThread>
  ),
};

function StreamingThreadDemo() {
  const [messages] = React.useState<ConversationMessage[]>([
    {
      id: "user-1",
      role: "user",
      content: "Draft the announcement post.",
    },
    {
      id: "assistant-1",
      role: "assistant",
      content: "I’m drafting a concise launch announcement",
      isStreaming: true,
    },
  ]);

  return (
    <ConversationThread isStreaming={true} messages={messages}>
      <ConversationHeader>
        <ConversationTitle>Workspace assistant</ConversationTitle>
      </ConversationHeader>
      <ConversationMessages>
        <ConversationEmpty />
        <ConversationScrollButton />
        <ConversationLoading />
      </ConversationMessages>
    </ConversationThread>
  );
}

export const Streaming: Story = {
  render: () => <StreamingThreadDemo />,
};

const sendSuggestion = fn();

/** A suggestion chip in the empty state sends its text through `onSend`. */
export const SendSuggestion: Story = {
  play: async ({ canvas, userEvent }) => {
    sendSuggestion.mockClear();
    await userEvent.click(
      canvas.getByRole("button", { name: "Write the release note" }),
    );
    await expect(sendSuggestion).toHaveBeenCalledOnce();
    await expect(sendSuggestion).toHaveBeenCalledWith("Write the release note");
  },
  render: () => (
    <ConversationThread messages={[]} onSend={sendSuggestion}>
      <ConversationMessages>
        <ConversationEmpty>
          <ConversationSuggestions
            suggestions={[
              "Review the failing CI job",
              "Write the release note",
            ]}
          />
        </ConversationEmpty>
      </ConversationMessages>
    </ConversationThread>
  ),
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

const LONG_THREAD: ConversationMessage[] = Array.from(
  { length: 6 },
  (_, index): ConversationMessage[] => [
    { content: `Question ${index + 1}`, id: `user-${index}`, role: "user" },
    {
      content: `Answer ${index + 1}: the checks passed and the branch is ready to merge.`,
      id: `assistant-${index}`,
      role: "assistant",
    },
  ],
).flat();
const retry = fn();
const feedback = fn();

/**
 * The log opens scrolled to the newest message. Scrolling up shows "Scroll to
 * bottom", which brings the log back down and hides itself. The retry and
 * feedback buttons on an answer report its id.
 */
export const ScrollAndMessageActions: Story = {
  play: async ({ canvas, userEvent }) => {
    retry.mockClear();
    feedback.mockClear();
    const log = canvas.getByRole("log", { name: "Conversation messages" });
    await waitFor(() =>
      expect(log.scrollTop + log.clientHeight).toBeGreaterThanOrEqual(
        log.scrollHeight - 1,
      ),
    );
    await expect(
      canvas.queryByRole("button", { name: "Scroll to bottom" }),
    ).toBeNull();
    log.scrollTop = 0;
    const toBottom = await canvas.findByRole("button", {
      name: "Scroll to bottom",
    });
    await userEvent.click(toBottom);
    await waitFor(() =>
      expect(
        canvas.queryByRole("button", { name: "Scroll to bottom" }),
      ).toBeNull(),
    );
    const nth = (name: string, index: number): HTMLElement => {
      const button = canvas.getAllByRole("button", { name }).at(index);
      if (!button) throw new Error(`No "${name}" button at ${index}`);
      return button;
    };
    await expect(
      canvas.getAllByRole("button", { name: "Retry message" }),
    ).toHaveLength(6);
    await userEvent.click(nth("Retry message", 5));
    await expect(retry).toHaveBeenCalledOnce();
    await expect(retry).toHaveBeenCalledWith("assistant-5");
    await userEvent.click(nth("Negative feedback", 2));
    await expect(feedback).toHaveBeenCalledOnce();
    await expect(feedback).toHaveBeenCalledWith("assistant-2", "negative");
  },
  render: () => (
    <div className="h-80">
      <ConversationThread
        messages={LONG_THREAD}
        onFeedback={feedback}
        onRetry={retry}
      >
        <ConversationMessages>
          <ConversationScrollButton />
        </ConversationMessages>
      </ConversationThread>
    </div>
  ),
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};
