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
  type PreparedSource,
  prepareSource,
  readCitations,
  sourceEvents,
  toolResult,
} from "./events";
import { PartIds } from "./part-ids";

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

function hydrateInput(part: ToolPart, callId: string): EventBody[] {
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

function hydrateResult(part: ToolPart, callId: string): EventBody[] {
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

function hydrateTool(
  part: ToolPart,
  { callId, messageId }: { callId: string; messageId: string },
): EventBody[] {
  const name =
    part.type === "dynamic-tool" ? part.toolName : part.type.slice(5);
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
    ...hydrateInput(part, callId),
    ...(approval
      ? [
          approvalRequest(
            { callId, interruptId: approval.id },
            name,
            approval.requestReason,
          ),
        ]
      : []),
    ...hydrateResult(part, callId),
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
  ids: PartIds,
): EventBody[] {
  if (part.type === "text" || part.type === "reasoning") {
    const fallback = `${messageId}:${String(index)}`;
    const id = "id" in part && typeof part.id === "string" ? part.id : fallback;
    if (ids.get(part.type, id) !== undefined) return [];
    const ref = { messageId, partId: ids.allocate(part.type, id) };
    return hydrateText(part, ref);
  }
  if ("toolCallId" in part && ids.get("tool", part.toolCallId) === undefined)
    return hydrateTool(part, {
      callId: ids.allocate("tool", part.toolCallId),
      messageId,
    });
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

function applyPart(
  frame: AgentUiSnapshot,
  { ids, problems }: { ids: PartIds; problems: AgentUiProblem[] },
  build: () => AgentUiProblem | EventBody[],
) {
  const size = ids.size;
  const next = applyProjection(frame, build(), problems);
  if (next === frame && ids.size !== size) ids.rollback(size);
  return next;
}

function applySourceParts(
  frame: AgentUiSnapshot,
  context: { ids: PartIds; messageId: string; problems: AgentUiProblem[] },
  sources: readonly PreparedSource[],
) {
  return applyPart(frame, context, () => {
    const { events, problem } = sourceEvents(
      sources,
      context.messageId,
      context.ids,
    );
    if (problem) context.problems.push(problem);
    return events;
  });
}

function hydrateParts(
  message: UIMessage,
  snapshot: AgentUiSnapshot,
  { isTrustedApprovalAck, problems, status }: ProjectionContext,
) {
  const { id: messageId, parts } = message;
  const context = { ids: new PartIds(), messageId, problems };
  const citations: PreparedSource[][] = [];
  const current = parts.reduce((frame, part, index) => {
    if (part.type === "step-start")
      return applySourceParts(frame, context, citations.splice(0).flat());
    if ("sourceId" in part)
      return applySourceParts(frame, context, [prepareSource(part)]);
    const next = applyPart(frame, context, () =>
      "data" in part
        ? hydrateData(part, message, isTrustedApprovalAck)
        : hydratePart(part, { index, messageId }, context.ids),
    );
    if (next !== frame && part.type === "text" && part.citations)
      citations.push(readCitations(part.citations));
    return next;
  }, snapshot);
  // UIMessage has no finish-step marker. Wait for the next step or terminal status.
  return status === "streaming"
    ? current
    : applySourceParts(current, context, citations.flat());
}

function hydrateMessage(
  message: UIMessage,
  snapshot: AgentUiSnapshot,
  context: ProjectionContext,
) {
  const { id: messageId, role } = message;
  const { error, problems, status } = context;
  const opening: EventBody = { messageId, role, type: "message.start" };
  const start = applyProjection(snapshot, [opening], problems);
  const current = hydrateParts(message, start, context);
  return applyProjection(
    current,
    terminalEvent(messageId, status, error),
    problems,
  );
}

/**
 * Rebuild a renderable frame from SDK messages. Record chunks for delta
 * boundaries, explicit step ends, and exact error stages. The host predicate must
 * verify assistant acknowledgements before they settle requests. Give persisted
 * state patches unique data IDs.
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
