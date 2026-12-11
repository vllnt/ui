import type { UseChatHelpers } from "@ai-sdk/react";
import {
  type AgentUiProblem,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
} from "@vllnt/ui-core/agent";
import type { DynamicToolUIPart, ToolUIPart, UIMessage } from "ai";

import {
  applicationEvent,
  applyEvents,
  approvalRequest,
  type EventBody,
  jsonValue,
  sourceEvent,
  toolResult,
} from "./events";

type Part = UIMessage["parts"][number];
type ToolPart = DynamicToolUIPart | ToolUIPart;

export type AISdkProjectionOptions = {
  error?: UseChatHelpers<UIMessage>["error"];
  status?: "aborted" | UseChatHelpers<UIMessage>["status"];
  streamId: string;
};

function hydrateInput(part: ToolPart): EventBody[] {
  const callId = part.toolCallId;
  const input = jsonValue(part.input);
  if (part.state === "input-streaming") {
    const delta =
      part.rawInput ??
      (input === undefined ? undefined : JSON.stringify(input));
    return delta === undefined
      ? []
      : [{ callId, delta, type: "tool.args.delta" }];
  }
  if (part.state === "output-error" && part.input === undefined) {
    return [
      {
        callId,
        error: { message: part.errorText },
        stage: "input",
        type: "tool.error",
      },
    ];
  }
  return [
    {
      callId,
      input: input === undefined ? "Tool input is unavailable." : input,
      type: "tool.args.ready",
    },
  ];
}

function hydrateResult(part: ToolPart): EventBody[] {
  const callId = part.toolCallId;
  switch (part.state) {
    case "output-available":
      return [toolResult(callId, part.output, part.preliminary)];
    case "output-denied":
      return [{ callId, type: "tool.denied" }];
    case "output-error":
      return part.input === undefined
        ? []
        : [
            {
              callId,
              error: { message: part.errorText },
              stage: "output",
              type: "tool.error",
            },
          ];
    case "input-streaming":
    case "input-available":
    case "approval-requested":
    case "approval-responded":
      return [];
  }
}

function hydrateTool(part: ToolPart, messageId: string): EventBody[] {
  const name =
    part.type === "dynamic-tool" ? part.toolName : part.type.slice(5);
  const callId = part.toolCallId;
  const encoding =
    part.state === "input-streaming" ? part.inputEncoding : undefined;
  const approval = part.approval;
  return [
    {
      callId,
      messageId,
      name,
      type: "tool.start",
      ...(encoding && { encoding }),
    },
    ...hydrateInput(part),
    ...(approval
      ? [
          approvalRequest(
            { callId, interruptId: approval.id },
            name,
            approval.requestReason,
          ),
        ]
      : []),
    ...hydrateResult(part),
  ];
}

function hydrateText(
  part: Extract<Part, { type: "reasoning" | "text" }>,
  ref: { messageId: string; partId: string },
): EventBody[] {
  const events: EventBody[] = [
    { ...ref, type: `${part.type}.start` },
    { ...ref, delta: part.text, type: `${part.type}.delta` },
  ];
  if (part.state !== "streaming")
    events.push({ ...ref, type: `${part.type}.finish` });
  return events;
}

function hydratePart(
  part: Part,
  messageId: string,
  index: number,
): EventBody[] {
  const ref = { messageId, partId: `${messageId}:${String(index)}` };
  if (part.type === "text" || part.type === "reasoning")
    return hydrateText(part, ref);
  if ("sourceId" in part) return [sourceEvent(part, ref)];
  if ("toolCallId" in part) return hydrateTool(part, messageId);
  return [];
}

function terminalEvent(
  messageId: string,
  status: AISdkProjectionOptions["status"],
  error: Error | undefined,
): EventBody[] {
  if (status === "streaming") return [];
  if (status === "error") {
    return [
      {
        error: { message: error?.message ?? "The response failed." },
        messageId,
        type: "error",
      },
    ];
  }
  return [
    {
      messageId,
      status: status === "aborted" ? "aborted" : "complete",
      type: "message.finish",
    },
  ];
}

function hydrateMessage(
  { id: messageId, parts, role }: UIMessage,
  terminal: readonly EventBody[],
  snapshot: AgentUiSnapshot,
) {
  const problems: AgentUiProblem[] = [];
  const apply = (current: AgentUiSnapshot, events: readonly EventBody[]) => {
    const result = applyEvents(current, events);
    if (result.problem) problems.push(result.problem);
    return result.snapshot;
  };
  const start = apply(snapshot, [{ messageId, role, type: "message.start" }]);
  const current = parts.reduce((frame, part, index) => {
    if (!("data" in part))
      return apply(frame, hydratePart(part, messageId, index));
    const event = applicationEvent(part.type, part.data);
    if (event && "type" in event) return apply(frame, [event]);
    if (event) problems.push(event);
    return frame;
  }, start);
  return { problems, snapshot: apply(current, terminal) };
}

/**
 * Rebuild a renderable frame from SDK messages. Keys stay stable when parts are
 * appended. Regeneration and edits replace the frame. Record chunks for delta
 * boundaries and exact error stages. Host acknowledgement data settles approval
 * requests. Give persisted state patches unique data IDs.
 */
export function projectAISdkMessages(
  messages: readonly UIMessage[],
  { error, status = "ready", streamId }: AISdkProjectionOptions,
): { problems: readonly AgentUiProblem[]; snapshot: AgentUiSnapshot } {
  const lastMessageIndex = messages.length - 1;
  const last = messages[lastMessageIndex];
  const latestAssistant = last?.role === "assistant" ? last.id : undefined;
  const problems: AgentUiProblem[] = [];
  const snapshot = messages.reduce((current, message) => {
    const terminal = terminalEvent(
      message.id,
      message.id === latestAssistant ? status : "ready",
      error,
    );
    const frame = hydrateMessage(message, terminal, current);
    problems.push(...frame.problems);
    return frame.snapshot;
  }, createAgentUiSnapshot(streamId));
  const final =
    status === "error" && latestAssistant === undefined
      ? applyEvents(snapshot, [
          {
            error: { message: error?.message ?? "The response failed." },
            type: "error",
          },
        ]).snapshot
      : snapshot;
  return { problems, snapshot: final };
}
