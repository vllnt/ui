"use client";

import { useId, useState } from "react";

import type {
  AgentUiInterrupt,
  AgentUiPart,
  AgentUiSnapshot,
  Decision,
  Json,
} from "@vllnt/ui-core/agent";

import { AISourceCitation } from "../../atoms/ai-source-citation/ai-source-citation";
import { AIStreamingText } from "../../atoms/ai-streaming-text/ai-streaming-text";
import { Button } from "../../atoms/button/button";
import { Label } from "../../atoms/label/label";
import { NativeSelect } from "../../atoms/native-select/native-select";
import { Reasoning } from "../../atoms/reasoning/reasoning";
import { Skeleton } from "../../atoms/skeleton/skeleton";
import { Textarea } from "../../atoms/textarea/textarea";
import { AIChatInput } from "../ai-chat-input/ai-chat-input";
import { AIMessageBubble } from "../ai-message-bubble/ai-message-bubble";
import { AIToolCallDisplay } from "../ai-tool-call-display/ai-tool-call-display";
import { ApprovalRequest } from "../approval-request/approval-request";

import {
  filename,
  recordReplay,
  type ReplayScenario,
  revisedFilename,
  scenarios,
} from "./agent-replay.visual.events";
import {
  ConversationEmpty,
  ConversationHeader,
  type ConversationMessage,
  ConversationMessages,
  ConversationScrollButton,
  ConversationThread,
  ConversationTitle,
} from "./conversation-thread";

function formatOutput(output: Json) {
  return typeof output === "string" ? output : JSON.stringify(output);
}

function ReplayTool({
  part,
}: {
  part: Extract<AgentUiPart, { kind: "tool" }>;
}) {
  const { argsText, input, name, result } = part;
  const shared = {
    announce: false,
    className: "rounded-lg p-3 shadow-none",
    input:
      input === undefined
        ? argsText || "Waiting for arguments…"
        : JSON.stringify(input),
    toolName: name,
  };

  switch (result.status) {
    case "complete":
      return (
        <AIToolCallDisplay
          {...shared}
          output={formatOutput(result.output)}
          phase="ready"
        />
      );
    case "denied":
      return <AIToolCallDisplay {...shared} status="denied" />;
    case "error":
      return (
        <AIToolCallDisplay
          {...shared}
          errorMessage={result.error.message}
          phase="error"
        />
      );
    case "pending":
      return (
        <AIToolCallDisplay
          {...shared}
          phase={input === undefined && argsText ? "streaming" : "loading"}
        />
      );
    case "preliminary":
      return (
        <AIToolCallDisplay
          {...shared}
          output={formatOutput(result.output)}
          phase="streaming"
        />
      );
  }
}

function EditFilename({
  onDecision,
}: {
  onDecision: (decision: Decision) => void;
}) {
  const [draft, setDraft] = useState(revisedFilename);
  const id = useId();
  const valid = /^[a-z0-9-]{1,48}\.csv$/i.test(draft);

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Filename</Label>
      <Textarea
        aria-describedby={`${id}-help`}
        className="min-h-10 resize-none"
        id={id}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
        }}
        rows={1}
        value={draft}
      />
      <p className="text-xs text-muted-foreground" id={`${id}-help`}>
        Use letters, numbers or hyphens and end with .csv.
      </p>
      <Button
        className="justify-self-start"
        disabled={!valid}
        onClick={() => {
          onDecision({ action: "edit", input: { filename: draft } });
        }}
        type="button"
        variant="outline"
      >
        Save filename
      </Button>
    </div>
  );
}

type ApprovalHost = {
  onDecision: (decision: Decision) => void;
  resumeSeq?: number;
  submittedDecision?: Decision;
};

function ReplayApproval({
  error,
  interrupt,
  onDecision,
  resumeSeq,
  submittedDecision,
}: ApprovalHost & {
  error?: string;
  interrupt: AgentUiInterrupt;
}) {
  const { actions, decision, id, prompt } = interrupt;
  const edited = decision?.action === "edit" ? decision.input : undefined;
  const action =
    edited &&
    typeof edited === "object" &&
    "filename" in edited &&
    typeof edited.filename === "string"
      ? edited.filename
      : filename;

  return (
    <ApprovalRequest
      acknowledgement={
        decision ? { decision, interruptId: id, seq: resumeSeq } : undefined
      }
      action={action}
      actions={
        <>
          {error ? <p>{error}</p> : null}
          {actions.includes("edit") ? (
            <EditFilename onDecision={onDecision} />
          ) : null}
          {actions.includes("retry") ? (
            <Button
              onClick={() => {
                onDecision({ action: "retry" });
              }}
              type="button"
              variant="outline"
            >
              Retry export
            </Button>
          ) : null}
        </>
      }
      announce={false}
      className="gap-2 p-3 sm:gap-3 sm:p-4"
      interruptId={id}
      onApprove={() => {
        onDecision({ action: "approve" });
      }}
      onDeny={() => {
        onDecision({ action: "deny" });
      }}
      submittedDecision={submittedDecision}
      title={prompt}
    />
  );
}

function renderPart(part: Exclude<AgentUiPart, { kind: "tool" }>) {
  switch (part.kind) {
    case "reasoning":
      return (
        <Reasoning isStreaming={part.streaming} key={part.partId}>
          {part.text || "Preparing a plan…"}
        </Reasoning>
      );
    case "source":
      return (
        <AISourceCitation
          href={part.url}
          key={part.partId}
          source="Recorded source"
          title={part.title ?? part.url ?? "Source"}
        />
      );
    case "text":
      return (
        <div key={part.partId}>
          {part.streaming && !part.text ? (
            <Skeleton aria-hidden="true" className="h-5 w-3/4" />
          ) : (
            <AIStreamingText
              aria-live="off"
              isStreaming={part.streaming}
              text={part.text}
            />
          )}
        </div>
      );
  }
}

function ReplayControls({
  frame,
  frameCount,
  onSeek,
}: {
  frame: ReturnType<typeof recordReplay>[number];
  frameCount: number;
  onSeek: (cursor: number) => void;
}) {
  const { announcement, event, snapshot } = frame;
  const cursor = snapshot.lastSeq;
  return (
    <div className="shrink-0 space-y-1 border-b border-border p-2 sm:space-y-2 sm:p-3">
      <div
        aria-label="Replay controls"
        className="flex flex-wrap items-center gap-2"
        role="group"
      >
        <Button
          aria-disabled={cursor === 0}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={() => {
            onSeek(cursor - 1);
          }}
          size="sm"
          type="button"
          variant="outline"
        >
          Previous
        </Button>
        <Button
          aria-disabled={cursor === frameCount - 1}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={() => {
            onSeek(cursor + 1);
          }}
          size="sm"
          type="button"
        >
          Next
        </Button>
        <Button
          aria-disabled={cursor === 0}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={() => {
            onSeek(0);
          }}
          size="sm"
          type="button"
          variant="ghost"
        >
          Reset
        </Button>
        <span className="text-xs tabular-nums text-muted-foreground">
          Frame {cursor} / {frameCount - 1}
        </span>
      </div>
      <p
        aria-live="polite"
        className="min-h-10 text-sm text-muted-foreground"
        data-event={event?.type}
        data-frame={cursor}
        role="status"
      >
        {announcement}
      </p>
    </div>
  );
}

function ReplayMessage({
  host,
  id,
  role,
  snapshot,
}: Pick<ConversationMessage, "id" | "role"> & {
  host: ApprovalHost;
  snapshot: AgentUiSnapshot;
}) {
  const { interrupts, messages, state } = snapshot;
  const parts = messages.find((message) => message.id === id)?.parts;
  const preparedRows =
    state &&
    typeof state === "object" &&
    "preparedRows" in state &&
    typeof state.preparedRows === "number"
      ? state.preparedRows
      : undefined;
  const approvalError =
    state &&
    typeof state === "object" &&
    "approvalError" in state &&
    typeof state.approvalError === "string"
      ? state.approvalError
      : undefined;

  return (
    <div className="mb-2 min-w-0 sm:mb-4" data-message-id={id}>
      <AIMessageBubble
        author={role === "user" ? "You" : "Assistant"}
        className="break-words rounded-lg shadow-none"
        messageRole={role}
      >
        <div className="space-y-2">
          {parts?.map((part) => {
            if (part.kind !== "tool") return renderPart(part);
            const interrupt = interrupts.find(
              (item) => item.callId === part.callId,
            );
            return (
              <div className="min-w-0 space-y-2" key={`tool:${part.callId}`}>
                <ReplayTool part={part} />
                {preparedRows === undefined ? null : (
                  <p className="rounded-lg border border-border px-3 py-2 text-sm">
                    Prepared rows: {preparedRows}
                  </p>
                )}
                {interrupt ? (
                  <ReplayApproval
                    error={approvalError}
                    interrupt={interrupt}
                    {...host}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </AIMessageBubble>
    </div>
  );
}

function ReplayComposer() {
  return (
    <AIChatInput
      className="shrink-0 rounded-lg p-2 shadow-none sm:p-3"
      inputLabel="Follow-up message"
      textareaProps={{
        className:
          "min-h-10 resize-none bg-transparent focus-visible:ring-inset focus-visible:ring-offset-0",
        placeholder: "Follow-up messages are off during replay",
        readOnly: true,
        rows: 1,
      }}
      value=""
    />
  );
}

function toConversationMessages(snapshot: AgentUiSnapshot) {
  return snapshot.messages.flatMap(
    ({ id, role, status }): ConversationMessage[] =>
      role === "assistant" || role === "user"
        ? [{ content: "", id, isStreaming: status === "streaming", role }]
        : [],
  );
}

function ReplayThread({
  initialFrame,
  scenario,
}: {
  initialFrame: number;
  scenario: ReplayScenario;
}) {
  const [frames, setFrames] = useState(() => recordReplay(scenario));
  const [cursor, setCursor] = useState(initialFrame);
  const [submittedDecision, setSubmittedDecision] = useState<Decision>();
  const current = frames[cursor];
  if (!current) throw new Error(`Missing replay frame ${cursor}`);
  const { snapshot } = current;
  const resumeSeq = frames.find(({ event }) => event?.type === "resume")?.event
    ?.seq;
  const messages = toConversationMessages(snapshot);

  function seek(next: number) {
    if (next < 0 || next >= frames.length || next === cursor) return;
    if (next === 0) {
      setSubmittedDecision(undefined);
      setFrames(recordReplay(scenario));
    }
    setCursor(next);
  }

  function receiveHostResponse(decision: Decision) {
    const response = frames[cursor + 1]?.event;
    if (response?.type !== "state.snapshot" && response?.type !== "resume") {
      return;
    }
    // The rejection frame leaves the interrupt pending for another attempt.
    if (response.type === "resume") {
      setFrames(recordReplay(scenario, decision));
      setSubmittedDecision(decision);
    }
    setCursor(response.seq);
  }

  const host = {
    onDecision: receiveHostResponse,
    resumeSeq,
    submittedDecision,
  };
  return (
    <ConversationThread
      isStreaming={messages.some((message) => message.isStreaming)}
      messages={messages}
    >
      <ReplayControls
        frame={current}
        frameCount={frames.length}
        onSeek={seek}
      />
      <ConversationMessages
        announce={false}
        renderMessage={({ id, role }) => (
          <ReplayMessage host={host} id={id} role={role} snapshot={snapshot} />
        )}
      >
        <ConversationEmpty>
          <p className="text-sm text-muted-foreground">
            Choose Next to play the recording.
          </p>
        </ConversationEmpty>
        <ConversationScrollButton />
      </ConversationMessages>
      <ReplayComposer />
    </ConversationThread>
  );
}

export function AgentReplay({
  initialFrame = 0,
  initialScenario = "approval",
}: {
  initialFrame?: number;
  initialScenario?: ReplayScenario;
}) {
  const [replay, setReplay] = useState({
    scenario: initialScenario,
    startFrame: initialFrame,
  });
  const { scenario, startFrame } = replay;
  return (
    <section
      aria-label="Agent replay"
      className="mx-auto flex h-dvh w-full max-w-3xl min-w-0 flex-col bg-background text-foreground"
    >
      <ConversationHeader className="flex-wrap justify-between gap-2 py-2 sm:py-3">
        <ConversationTitle>Agent replay</ConversationTitle>
        <NativeSelect
          aria-label="Scenario"
          onChange={(event) => {
            setReplay({
              scenario: event.currentTarget.value as ReplayScenario,
              startFrame: 0,
            });
          }}
          rootClassName="w-auto min-w-40"
          value={scenario}
        >
          {Object.entries(scenarios).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </ConversationHeader>
      <ReplayThread
        initialFrame={startFrame}
        key={scenario}
        scenario={scenario}
      />
    </section>
  );
}
