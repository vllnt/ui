import type { AgentUiPart, AgentUiSnapshot } from "@vllnt/ui-core/agent";
import type { UIMessageChunk } from "ai";

import {
  approvalRequest,
  type EventBody,
  jsonValue,
  toolResult,
} from "./events";

export type ToolChunk = Extract<UIMessageChunk, { toolCallId: string }>;
export type TextChunk = Extract<
  UIMessageChunk,
  { id: string; type: `reasoning-${string}` | `text-${string}` }
>;
type ToolPart = Extract<AgentUiPart, { kind: "tool" }>;
type NamedToolChunk = Extract<ToolChunk, { toolName: string }>;

export function findTool(
  snapshot: AgentUiSnapshot,
  { callId, messageId }: { callId: string; messageId: string },
): ToolPart | undefined {
  const matches = (part: AgentUiPart): part is ToolPart =>
    part.kind === "tool" && part.callId === callId;
  return snapshot.messages
    .find(({ id }) => id === messageId)
    ?.parts.find(matches);
}

function inputEvent(
  chunk: Exclude<NamedToolChunk, { type: "tool-input-start" }>,
  callId: string,
): EventBody {
  const input = jsonValue(chunk.input);
  return chunk.type === "tool-input-available"
    ? {
        callId,
        input: input === undefined ? "Tool input is unavailable." : input,
        type: "tool.args.ready",
      }
    : {
        callId,
        error: { message: chunk.errorText },
        ...(input === undefined ? {} : { failedInput: input }),
        stage: "input",
        type: "tool.error",
      };
}

export function namedToolEvents(
  chunk: NamedToolChunk,
  ref: { callId: string; messageId: string },
  exists: boolean,
): EventBody[] {
  const start: EventBody = {
    ...ref,
    name: chunk.toolName,
    type: "tool.start",
  };
  if (chunk.type === "tool-input-start") {
    return [
      {
        ...start,
        ...(chunk.inputEncoding && { encoding: chunk.inputEncoding }),
      },
    ];
  }
  return exists
    ? [inputEvent(chunk, ref.callId)]
    : [start, inputEvent(chunk, ref.callId)];
}

export function toolEvent(
  chunk: Exclude<ToolChunk, NamedToolChunk>,
  tool: ToolPart,
): EventBody {
  const { callId, name } = tool;
  switch (chunk.type) {
    case "tool-input-delta":
      return { callId, delta: chunk.inputTextDelta, type: "tool.args.delta" };
    case "tool-approval-request":
      return approvalRequest(
        { callId, interruptId: chunk.approvalId },
        name,
        chunk.reason,
      );
    case "tool-output-available":
      return toolResult(callId, chunk.output, chunk.preliminary);
    case "tool-output-error":
      return {
        callId,
        error: { message: chunk.errorText },
        stage: "output",
        type: "tool.error",
      };
    case "tool-output-denied":
      return { callId, type: "tool.denied" };
  }
}

export function textEvent(
  chunk: TextChunk,
  messageId: string,
  partId: string,
): EventBody {
  const ref = { messageId, partId };
  switch (chunk.type) {
    case "text-start":
      return { ...ref, type: "text.start" };
    case "text-delta":
      return { ...ref, delta: chunk.delta, type: "text.delta" };
    case "text-end":
      return { ...ref, type: "text.finish" };
    case "reasoning-start":
      return { ...ref, type: "reasoning.start" };
    case "reasoning-delta":
      return { ...ref, delta: chunk.delta, type: "reasoning.delta" };
    case "reasoning-end":
      return { ...ref, type: "reasoning.finish" };
  }
}
