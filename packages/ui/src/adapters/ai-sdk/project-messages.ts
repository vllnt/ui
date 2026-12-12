import type { UseChatHelpers } from "@ai-sdk/react";
import {
  type AgentUiPart,
  type AgentUiProblem,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
} from "@vllnt/ui-core/agent";
import type { DynamicToolUIPart, ToolUIPart, UIMessage } from "ai";

import {
  applicationEvent,
  applyEvents,
  approvalRequest,
  citationEvents,
  contentPartId,
  type EventBody,
  jsonValue,
  sourceEvents,
  toolResult,
} from "./events";

type Part = UIMessage["parts"][number];
type ToolPart = DynamicToolUIPart | ToolUIPart;

export type AISdkProjectionOptions = {
  error?: UseChatHelpers<UIMessage>["error"];
  /** Verify the host issued this acknowledgement for this message. */
  isTrustedApprovalAck?: (messageId: string, data: unknown) => boolean;
  status?: "aborted" | UseChatHelpers<UIMessage>["status"];
  streamId: string;
};

type ProjectionContext = AISdkProjectionOptions & {
  problems: AgentUiProblem[];
};

function hydrateInput(part: ToolPart): EventBody[] {
  const callId = part.toolCallId;
  const input = jsonValue(part.input);
  if (part.state === "input-streaming") {
    const inputText =
      part.inputEncoding === "text" && typeof input === "string"
        ? input
        : JSON.stringify(input);
    const delta = part.rawInput ?? inputText;
    return delta === undefined
      ? []
      : [{ callId, delta, type: "tool.args.delta" }];
  }
  if (part.state === "output-error" && part.input === undefined) {
    const error = { message: part.errorText };
    return [{ callId, error, stage: "input", type: "tool.error" }];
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
  { index, messageId }: { index: number; messageId: string },
  parts: readonly AgentUiPart[],
): EventBody[] {
  if (part.type === "text" || part.type === "reasoning") {
    const fallback = `${messageId}:${String(index)}`;
    const id = part.type === "reasoning" ? (part.id ?? fallback) : fallback;
    const ref = { messageId, partId: contentPartId(id, parts, index) };
    return [
      ...hydrateText(part, ref),
      ...(part.type === "text"
        ? citationEvents(part.citations, messageId, parts)
        : []),
    ];
  }
  if ("sourceId" in part) return sourceEvents([part], messageId, parts);
  if ("toolCallId" in part) return hydrateTool(part, messageId);
  return [];
}

function responseError(
  error: Error | undefined,
  messageId?: string,
): EventBody {
  return {
    error: { message: error?.message ?? "The response failed." },
    ...(messageId === undefined ? {} : { messageId }),
    type: "error",
  };
}

function terminalEvent(
  messageId: string,
  status: AISdkProjectionOptions["status"],
  error: Error | undefined,
): EventBody[] {
  if (status === "streaming") return [];
  if (status === "error") return [responseError(error, messageId)];
  return [
    {
      messageId,
      status: status === "aborted" ? "aborted" : "complete",
      type: "message.finish",
    },
  ];
}

function hydrateData(
  part: Extract<Part, { data: unknown }>,
  message: UIMessage,
  isTrustedApprovalAck: AISdkProjectionOptions["isTrustedApprovalAck"],
): AgentUiProblem | EventBody[] {
  if (
    part.type === "data-agent-approval-ack" &&
    (message.role !== "assistant" ||
      !isTrustedApprovalAck?.(message.id, part.data))
  )
    return [];
  const event = applicationEvent(part.type, part.data);
  if (!event) return [];
  return "type" in event ? [event] : event;
}

function applyProjection(
  snapshot: AgentUiSnapshot,
  events: AgentUiProblem | EventBody[],
  problems: AgentUiProblem[],
) {
  if (!Array.isArray(events)) {
    problems.push(events);
    return snapshot;
  }
  const result = applyEvents(snapshot, events);
  if (result.problem) problems.push(result.problem);
  return result.snapshot;
}

function hydrateMessage(
  message: UIMessage,
  snapshot: AgentUiSnapshot,
  { error, isTrustedApprovalAck, problems, status }: ProjectionContext,
) {
  const { id: messageId, parts, role } = message;
  const opening: EventBody = { messageId, role, type: "message.start" };
  const start = applyProjection(snapshot, [opening], problems);
  const messageIndex = start.messages.findIndex(
    (item) => item.id === messageId,
  );
  const current = parts.reduce((frame, part, index) => {
    const events =
      "data" in part
        ? hydrateData(part, message, isTrustedApprovalAck)
        : hydratePart(
            part,
            { index, messageId },
            frame.messages[messageIndex]?.parts ?? [],
          );
    return applyProjection(frame, events, problems);
  }, start);
  return applyProjection(
    current,
    terminalEvent(messageId, status, error),
    problems,
  );
}

/**
 * Rebuild a renderable frame from SDK messages. Keys stay stable when parts are
 * appended. Regeneration and edits replace the frame. Record chunks for delta
 * boundaries and exact error stages. The host predicate must verify assistant
 * acknowledgements before they settle requests. Give persisted state patches
 * unique data IDs.
 */
export function projectAISdkMessages(
  messages: readonly UIMessage[],
  options: AISdkProjectionOptions,
): { problems: readonly AgentUiProblem[]; snapshot: AgentUiSnapshot } {
  const { error, status = "ready", streamId } = options;
  const lastMessageIndex = messages.length - 1;
  const last = messages[lastMessageIndex];
  const latestAssistant = last?.role === "assistant" ? last.id : undefined;
  const problems: AgentUiProblem[] = [];
  const snapshot = messages.reduce((current, message) => {
    return hydrateMessage(message, current, {
      ...options,
      problems,
      status: message.id === latestAssistant ? status : "ready",
    });
  }, createAgentUiSnapshot(streamId));
  const final =
    status === "error" && latestAssistant === undefined
      ? applyProjection(snapshot, [responseError(error)], problems)
      : snapshot;
  return { problems, snapshot: final };
}
