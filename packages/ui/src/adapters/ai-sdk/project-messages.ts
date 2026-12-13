import type { UseChatHelpers } from "@ai-sdk/react";
import {
  type AgentUiProblem,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
} from "@vllnt/ui-core/agent";
import type { DynamicToolUIPart, ToolUIPart, UIMessage } from "ai";

import { type AISdkApproval, ApprovalBindings } from "./approvals";
import {
  applicationEvent,
  applyEvents,
  approvalRequest,
  type EventBody,
  jsonValue,
  sourceEvent,
  toolResult,
} from "./events";
import { availableId, SourceBindings, sourceKey } from "./part-ids";

type Part = UIMessage["parts"][number];
type SourcePart = Extract<Part, { sourceId: string }>;
type TextPart = Extract<Part, { type: "reasoning" | "text" }>;
type ToolPart = DynamicToolUIPart | ToolUIPart;
type ToolRef = {
  callId: string;
  interruptId?: string;
  messageId: string;
  name: string;
};
export type AISdkProjectionOptions = {
  error?: UseChatHelpers<UIMessage>["error"];
  /** Verify the host issued this acknowledgement for this message. */
  isTrustedApprovalAck?: (messageId: string, data: unknown) => boolean;
  status?: "aborted" | UseChatHelpers<UIMessage>["status"];
  streamId: string;
};

type AISdkProjection = {
  /** Maps each core interrupt ID to its SDK approval and any ambiguity. */
  approvals: ReadonlyMap<string, AISdkApproval>;
  problems: readonly AgentUiProblem[];
  snapshot: AgentUiSnapshot;
};

type ProjectionContext = AISdkProjectionOptions & {
  approvalBindings: ApprovalBindings;
  problems: AgentUiProblem[];
  toolIds: Set<string>;
};

type MessageProjection = Pick<
  ProjectionContext,
  "approvalBindings" | "isTrustedApprovalAck" | "problems" | "toolIds"
> & {
  contentIds: Set<string>;
  message: UIMessage;
  ordinals: Record<TextPart["type"], number>;
  sources: SourceBindings;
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
  { callId, interruptId, messageId, name }: ToolRef,
): EventBody[] {
  const encoding =
    part.state === "input-streaming" ? part.inputEncoding : undefined;
  return [
    {
      callId,
      messageId,
      name,
      type: "tool.start",
      ...(encoding && { encoding }),
    },
    ...hydrateInput(part, callId),
    ...(interruptId === undefined
      ? []
      : [
          approvalRequest(
            { callId, interruptId },
            name,
            part.approval?.requestReason,
          ),
        ]),
    ...hydrateResult(part, callId),
  ];
}

function hydrateText(
  part: TextPart,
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
  { approvalBindings, isTrustedApprovalAck, message }: MessageProjection,
  snapshot: AgentUiSnapshot,
): AgentUiProblem | EventBody[] {
  if (
    part.type === "data-agent-approval-ack" &&
    (message.role !== "assistant" ||
      !isTrustedApprovalAck?.(message.id, part.data))
  )
    return [];
  const event = applicationEvent(part.type, part.data);
  if (!event) return [];
  if (!("type" in event)) return event;
  if (event.type !== "resume") return [event];
  const interruptId = approvalBindings.resolveAcknowledgement(
    event.interruptId,
    snapshot,
  );
  if (interruptId === undefined)
    return {
      code: "invalid-transition",
      message: `No tool approval matches AI SDK approval "${event.interruptId}".`,
    };
  if (typeof interruptId !== "string") return interruptId;
  const approval = snapshot.interrupts.find(
    (interrupt) => interrupt.id === interruptId,
  );
  return approval?.decision ? [] : [{ ...event, interruptId }];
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

function applyIdentifiedPart(
  snapshot: AgentUiSnapshot,
  {
    id,
    ids,
    problems,
  }: { id: string; ids: Set<string>; problems: AgentUiProblem[] },
  events: EventBody[],
) {
  const next = applyProjection(snapshot, events, problems);
  if (next !== snapshot) ids.add(id);
  return next;
}

function projectSource(
  snapshot: AgentUiSnapshot,
  part: SourcePart,
  { contentIds, message, problems, sources }: MessageProjection,
) {
  const { sourceId } = part;
  const key = sourceKey(part);
  const binding = sources.observe(sourceId, key);
  if (binding === "duplicate") return snapshot;
  if (binding === "conflict") {
    problems.push({
      code: "conflicting-ai-sdk-source",
      message: `Conflicting source "${sourceId}" in message "${message.id}".`,
    });
    return snapshot;
  }
  const partId = availableId(sourceId, contentIds);
  const next = applyIdentifiedPart(
    snapshot,
    { id: partId, ids: contentIds, problems },
    [sourceEvent(part, { messageId: message.id, partId })],
  );
  if (next !== snapshot) sources.bind(sourceId, key);
  return next;
}

function projectText(
  snapshot: AgentUiSnapshot,
  part: TextPart,
  { contentIds, message, ordinals, problems }: MessageProjection,
) {
  const { id: messageId } = message;
  const { type } = part;
  const ordinal = ordinals[type]++;
  const partId = availableId(
    `${messageId}:${type}:${String(ordinal)}`,
    contentIds,
  );
  return applyIdentifiedPart(
    snapshot,
    { id: partId, ids: contentIds, problems },
    hydrateText(part, { messageId, partId }),
  );
}

function projectTool(
  snapshot: AgentUiSnapshot,
  part: ToolPart,
  context: MessageProjection,
) {
  const { approvalBindings, message, problems, toolIds } = context;
  const name =
    part.type === "dynamic-tool" ? part.toolName : part.type.slice(5);
  const callId = availableId(part.toolCallId, toolIds);
  const binding = part.approval && {
    interruptId: approvalBindings.allocate(part.approval.id),
    sdkId: part.approval.id,
  };
  const next = applyIdentifiedPart(
    snapshot,
    { id: callId, ids: toolIds, problems },
    hydrateTool(part, {
      callId,
      messageId: message.id,
      name,
      ...(binding && { interruptId: binding.interruptId }),
    }),
  );
  if (next !== snapshot && binding)
    approvalBindings.bind(binding.interruptId, {
      sdkId: binding.sdkId,
      toolName: name,
    });
  return next;
}

function projectPart(
  snapshot: AgentUiSnapshot,
  part: Part,
  context: MessageProjection,
) {
  if ("toolCallId" in part) return projectTool(snapshot, part, context);
  if (part.type === "text" || part.type === "reasoning")
    return projectText(snapshot, part, context);
  if ("sourceId" in part) return projectSource(snapshot, part, context);
  if ("data" in part)
    return applyProjection(
      snapshot,
      hydrateData(part, context, snapshot),
      context.problems,
    );
  return snapshot;
}

function hydrateParts(
  message: UIMessage,
  snapshot: AgentUiSnapshot,
  {
    approvalBindings,
    isTrustedApprovalAck,
    problems,
    toolIds,
  }: ProjectionContext,
) {
  const context: MessageProjection = {
    approvalBindings,
    contentIds: new Set<string>(),
    isTrustedApprovalAck,
    message,
    ordinals: { reasoning: 0, text: 0 },
    problems,
    sources: new SourceBindings(),
    toolIds,
  };
  return message.parts.reduce(
    (frame, part) => projectPart(frame, part, context),
    snapshot,
  );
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
 * Rebuild a renderable frame from SDK messages. The host predicate must
 * verify assistant acknowledgements before they settle requests. Give persisted
 * state patches unique data IDs.
 */
export function projectAISdkMessages(
  messages: readonly UIMessage[],
  options: AISdkProjectionOptions,
): AISdkProjection {
  const { error, status = "ready", streamId } = options;
  const lastMessageIndex = messages.length - 1;
  const last = messages[lastMessageIndex];
  const latestAssistant = last?.role === "assistant" ? last.id : undefined;
  const approvalBindings = new ApprovalBindings();
  const problems: AgentUiProblem[] = [];
  const toolIds = new Set<string>();
  const snapshot = messages.reduce((current, message) => {
    return hydrateMessage(message, current, {
      ...options,
      approvalBindings,
      problems,
      status: message.id === latestAssistant ? status : "ready",
      toolIds,
    });
  }, createAgentUiSnapshot(streamId));
  const final =
    status === "error" && latestAssistant === undefined
      ? applyProjection(snapshot, [responseError(error)], problems)
      : snapshot;
  return {
    approvals: approvalBindings.project(final),
    problems,
    snapshot: final,
  };
}
