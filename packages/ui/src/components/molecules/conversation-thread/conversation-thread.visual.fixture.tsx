"use client";

import { type ComponentProps, useState } from "react";

import {
  type AgentUiEventV1,
  type AgentUiPart,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
  reduceAgentUiEvent,
} from "@vllnt/ui-core/agent";

import { AISourceCitation } from "../../atoms/ai-source-citation/ai-source-citation";
import { AIStreamingText } from "../../atoms/ai-streaming-text/ai-streaming-text";
import { Reasoning } from "../../atoms/reasoning/reasoning";
import { AIChatInput } from "../ai-chat-input/ai-chat-input";
import { AIMessageBubble } from "../ai-message-bubble/ai-message-bubble";
import { AIToolCallDisplay } from "../ai-tool-call-display/ai-tool-call-display";

import {
  ConversationHeader,
  type ConversationMessage,
  ConversationMessages,
  ConversationScrollButton,
  ConversationThread,
  ConversationTitle,
} from "./conversation-thread";

type EventBody<Event> = Event extends AgentUiEventV1
  ? Omit<Event, "seq" | "streamId" | "version">
  : never;

function appendEvents(
  snapshot: AgentUiSnapshot,
  events: EventBody<AgentUiEventV1>[],
): AgentUiSnapshot {
  return events.reduce((current, event) => {
    const step = reduceAgentUiEvent(current, {
      ...event,
      seq: current.lastSeq + 1,
      streamId: current.streamId,
      version: 1,
    });
    if (!step.ok) throw new Error(step.error.message);
    return step.snapshot;
  }, snapshot);
}

const question = { messageId: "question", partId: "question-text" };
const answer = { messageId: "answer" };
const reasoning = { ...answer, partId: "reasoning" };
const text = { ...answer, partId: "answer-text" };
// The core allows a part and a tool call to use the same ID.
const tool = { callId: reasoning.partId };
const sourceTitle = "Guide ARIA";

const streaming = appendEvents(createAgentUiSnapshot("atelier"), [
  { ...question, role: "user", type: "message.start" },
  { ...question, type: "text.start" },
  {
    ...question,
    delta: "Comment rendre un panneau accessible au clavier ?",
    type: "text.delta",
  },
  { ...question, type: "text.finish" },
  { ...question, status: "complete", type: "message.finish" },
  { ...answer, role: "assistant", type: "message.start" },
  { ...reasoning, type: "reasoning.start" },
  {
    ...reasoning,
    delta: "Verifier le bouton et son lien avec le panneau.",
    type: "reasoning.delta",
  },
  { ...reasoning, type: "reasoning.finish" },
  { ...tool, ...answer, name: "Consulter le guide ARIA", type: "tool.start" },
  { ...tool, input: { motif: "disclosure" }, type: "tool.args.ready" },
  { ...tool, output: sourceTitle, type: "tool.result" },
  { ...text, type: "text.start" },
  { ...text, delta: "Utilisez un bouton natif.", type: "text.delta" },
]);

const advancing = appendEvents(streaming, [
  { ...text, delta: " Indiquez son etat", type: "text.delta" },
]);

const settled = appendEvents(advancing, [
  {
    ...text,
    delta: " avec aria-expanded.",
    type: "text.delta",
  },
  { ...text, type: "text.finish" },
  {
    ...answer,
    partId: "source",
    title: sourceTitle,
    type: "source.add",
    url: "https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/",
  },
  { ...answer, status: "complete", type: "message.finish" },
]);

function renderTool({
  argsText,
  callId,
  input,
  name,
  result,
}: Extract<AgentUiPart, { kind: "tool" }>) {
  const descriptions = {
    complete: undefined,
    denied: "Acces refuse",
    error: "La consultation a echoue",
    pending: "Consultation en cours",
    preliminary: "Extrait provisoire",
  };
  const statuses = {
    complete: "complete",
    denied: "error",
    error: "error",
    pending: "running",
    preliminary: "running",
  } satisfies Record<
    typeof result.status,
    ComponentProps<typeof AIToolCallDisplay>["status"]
  >;
  const output =
    result.status === "preliminary"
      ? result.output
      : "error" in result
        ? result.error.message
        : undefined;
  return (
    <AIToolCallDisplay
      className="rounded-lg p-3 shadow-none"
      description={descriptions[result.status]}
      input={
        input === undefined ? argsText : JSON.stringify(input, undefined, 2)
      }
      key={`tool:${callId}`}
      output={
        typeof output === "string"
          ? output
          : JSON.stringify(output, undefined, 2)
      }
      status={statuses[result.status]}
      toolName={name}
    />
  );
}

function renderPart(part: AgentUiPart) {
  switch (part.kind) {
    case "reasoning":
      return (
        <Reasoning isStreaming={part.streaming} key={`part:${part.partId}`}>
          {part.text}
        </Reasoning>
      );
    case "source":
      return (
        <AISourceCitation
          href={part.url}
          key={`part:${part.partId}`}
          source="W3C WAI"
          title={part.title ?? part.url ?? "Source"}
        />
      );
    case "text":
      return (
        <AIStreamingText
          aria-live={undefined}
          isStreaming={part.streaming}
          key={`part:${part.partId}`}
          text={part.text}
        />
      );
    case "tool":
      return renderTool(part);
  }
}

function AgentComposer({ onSend }: { onSend: (message: string) => void }) {
  const [draft, setDraft] = useState("");

  return (
    <AIChatInput
      className="shrink-0 rounded-lg shadow-none"
      inputLabel="Votre message"
      onSubmit={(event) => {
        event.preventDefault();
        const content = draft.trim();
        if (!content) return;
        onSend(content);
        setDraft("");
      }}
      onValueChange={setDraft}
      submitLabel="Envoyer"
      textareaProps={{
        className:
          "min-h-16 resize-none border-transparent bg-transparent focus-visible:ring-inset focus-visible:ring-offset-0",
        placeholder: "Poser une autre question…",
        rows: 2,
      }}
      value={draft}
    />
  );
}

export function AgentConversation({
  frame = "settled",
  showComposer = false,
}: {
  frame?: "advancing" | "settled" | "streaming";
  showComposer?: boolean;
}) {
  const snapshot = { advancing, settled, streaming }[frame];
  const [followUps, setFollowUps] = useState<ConversationMessage[]>([]);
  const partsByMessage = new Map(
    snapshot.messages.map((message) => [message.id, message.parts]),
  );
  const messages = snapshot.messages.flatMap(
    ({ id, role, status }): ConversationMessage[] =>
      role === "assistant" || role === "user"
        ? [{ content: "", id, isStreaming: status === "streaming", role }]
        : [],
  );

  return (
    <div className="h-[min(48rem,calc(100dvh-2rem))] w-full max-w-2xl bg-background text-foreground">
      <ConversationThread
        isStreaming={frame !== "settled"}
        messages={[...messages, ...followUps]}
      >
        <ConversationHeader>
          <ConversationTitle>Atelier accessibilite</ConversationTitle>
        </ConversationHeader>
        <ConversationMessages
          renderMessage={({ content, id, role }) => (
            <div className="mb-4 min-w-0">
              <AIMessageBubble
                author={role === "user" ? "Vous" : "Assistant"}
                className="break-words rounded-lg shadow-none"
                messageRole={role}
              >
                <div className="space-y-2">
                  {partsByMessage.get(id)?.map(renderPart) ?? content}
                </div>
              </AIMessageBubble>
            </div>
          )}
        >
          <ConversationScrollButton />
        </ConversationMessages>
        {showComposer ? (
          <AgentComposer
            onSend={(content) => {
              setFollowUps((previous) => [
                ...previous,
                { content, id: `suivi-${previous.length}`, role: "user" },
              ]);
            }}
          />
        ) : null}
      </ConversationThread>
    </div>
  );
}
