import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import {
  type ConversationMessage,
  ConversationMessages,
  ConversationThread,
} from "./conversation-thread";
import { AgentConversation } from "./conversation-thread.visual.fixture";

const answer: ConversationMessage = {
  content: "Default answer",
  id: "answer",
  role: "assistant",
};
const question: ConversationMessage = {
  content: "Default question",
  id: "question",
  role: "user",
};

function thread(messages: ConversationMessage[]) {
  return (
    <ConversationThread messages={messages}>
      <ConversationMessages
        renderMessage={(message) => (
          <input aria-label={message.id} defaultValue={message.content} />
        )}
      />
    </ConversationThread>
  );
}

it("keys custom rows by message ID when an earlier row is inserted", () => {
  const { rerender } = render(thread([answer]));
  const log = within(screen.getByRole("log"));
  const editor = log.getByRole("textbox", { name: "answer" });
  fireEvent.change(editor, { target: { value: "Draft feedback" } });

  rerender(thread([question, { ...answer, content: "Updated answer" }]));

  expect(log.getAllByRole("textbox")).toEqual([
    log.getByRole("textbox", { name: "question" }),
    editor,
  ]);
  expect(editor).toHaveValue("Draft feedback");
  expect(log.queryByText("Updated answer")).not.toBeInTheDocument();
});

it("renders colliding agent part and tool IDs without duplicate React keys", () => {
  const logError = vi.spyOn(console, "error");
  try {
    render(<AgentConversation />);
    expect(
      screen.getByRole("button", { name: "Reasoned" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Consulter le guide ARIA")).toBeInTheDocument();
    expect(
      logError.mock.calls.map(([message]) => String(message)),
    ).not.toContainEqual(
      expect.stringContaining("Encountered two children with the same key"),
    );
  } finally {
    logError.mockRestore();
  }
});
