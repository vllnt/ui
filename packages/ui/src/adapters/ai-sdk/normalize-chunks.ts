import {
  type AgentUiEventV1,
  type AgentUiProblem,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
} from "@vllnt/ui-core/agent";
import type { UIMessageChunk } from "ai";

import {
  findTool,
  namedToolEvents,
  type TextChunk,
  textEvent,
  type ToolChunk,
  toolEvent,
} from "./chunk-events";
import {
  allocateId,
  applicationEvent,
  applyEvents,
  approvalResponse,
  citationEvents,
  contentPartId,
  type EventBody,
  sourceEvents,
} from "./events";

export type AISdkChunkResult = {
  events: readonly AgentUiEventV1[];
  problem?: AgentUiProblem;
  snapshot: AgentUiSnapshot;
};

/** The frame and wire-to-core part IDs needed to resume an ordered SDK stream. */
export type AISdkChunkCheckpoint = {
  readonly activePartIds: readonly (readonly [string, string])[];
  readonly snapshot: AgentUiSnapshot;
};

type SourceChunk = Extract<UIMessageChunk, { sourceId: string }>;
type DataChunk = Extract<UIMessageChunk, { data: unknown }>;
type BoundaryChunk = Exclude<
  UIMessageChunk,
  DataChunk | SourceChunk | TextChunk | ToolChunk
>;

class ChunkNormalizer {
  #snapshot: AgentUiSnapshot;
  #active: string | undefined;
  readonly #activeParts: Map<string, string>;

  constructor(
    snapshot: AgentUiSnapshot,
    activePartIds?: AISdkChunkCheckpoint["activePartIds"],
  ) {
    this.#snapshot = snapshot;
    const message = snapshot.messages.find(
      (message) =>
        message.role === "assistant" && message.status === "streaming",
    );
    this.#active = message?.id;
    this.#activeParts = new Map(
      activePartIds ??
        message?.parts.flatMap<[string, string]>((part) =>
          "streaming" in part && part.streaming
            ? [[`${part.kind}:${part.partId}`, part.partId]]
            : [],
        ),
    );
  }

  checkpoint = (): AISdkChunkCheckpoint => ({
    activePartIds: [...this.#activeParts],
    snapshot: this.#snapshot,
  });

  #commit(events: readonly EventBody[]): AISdkChunkResult {
    const result = applyEvents(this.#snapshot, events);
    this.#snapshot = result.snapshot;
    return result;
  }

  #idle(problem?: AgentUiProblem): AISdkChunkResult {
    return {
      events: [],
      ...(problem && { problem }),
      snapshot: this.#snapshot,
    };
  }

  #messageId() {
    const { lastSeq, messages } = this.#snapshot;
    return (
      this.#active ??
      allocateId(
        `assistant:${String(lastSeq + 1)}`,
        new Set(messages.map(({ id }) => id)),
        lastSeq + 1,
      )
    );
  }

  #parts(messageId: string) {
    return (
      this.#snapshot.messages.find((message) => message.id === messageId)
        ?.parts ?? []
    );
  }

  #withinMessage(messageId: string, events: readonly EventBody[]) {
    if (this.#active === messageId) return this.#commit(events);
    const start: EventBody = {
      messageId,
      role: "assistant",
      type: "message.start",
    };
    const result = this.#commit([
      ...(this.#active === undefined
        ? []
        : [
            {
              messageId: this.#active,
              status: "complete",
              type: "message.finish",
            } satisfies EventBody,
          ]),
      start,
      ...events,
    ]);
    if (!result.problem) {
      this.#active = messageId;
      this.#activeParts.clear();
    }
    return result;
  }

  #finish(
    status: "aborted" | "complete" | "error",
    message = "The response failed.",
  ) {
    const messageId = this.#active;
    const result =
      status === "error"
        ? this.#commit([
            {
              error: { message },
              ...(messageId === undefined ? {} : { messageId }),
              type: "error",
            },
          ])
        : this.#commit(
            messageId === undefined
              ? []
              : [{ messageId, status, type: "message.finish" }],
          );
    if (!result.problem) {
      this.#active = undefined;
      this.#activeParts.clear();
    }
    return result;
  }

  #pushTool(chunk: ToolChunk) {
    const tool = findTool(this.#snapshot, chunk.toolCallId);
    if ("toolName" in chunk) {
      const messageId = this.#messageId();
      const events = namedToolEvents(chunk, tool, messageId);
      return events[0]?.type === "tool.start"
        ? this.#withinMessage(messageId, events)
        : this.#commit(events);
    }
    return tool
      ? this.#commit([toolEvent(chunk, tool)])
      : this.#idle({
          code: "unknown-ai-sdk-tool",
          message: `Unknown tool call "${chunk.toolCallId}".`,
        });
  }

  #pushText(chunk: TextChunk) {
    const messageId = this.#messageId();
    const key = `${chunk.type.split("-")[0]}:${chunk.id}`;
    const current = this.#activeParts.get(key);
    const start = chunk.type.endsWith("-start");
    if (start && current !== undefined) {
      return this.#idle({
        code: "duplicate-ai-sdk-part",
        message: `Part "${chunk.id}" is already streaming.`,
      });
    }
    const parts = this.#parts(messageId);
    const partId = start
      ? contentPartId(chunk.id, parts, this.#snapshot.lastSeq + 1)
      : (current ?? chunk.id);
    const events = [textEvent(chunk, messageId, partId)];
    if (chunk.type === "text-end")
      events.push(
        ...citationEvents(chunk.citations, { messageId, partId }, parts),
      );
    const result = this.#withinMessage(messageId, events);
    if (result.problem) return result;
    if (start) this.#activeParts.set(key, partId);
    if (chunk.type.endsWith("-end")) this.#activeParts.delete(key);
    return result;
  }

  #pushBoundary(chunk: BoundaryChunk): AISdkChunkResult {
    switch (chunk.type) {
      case "start":
        return this.#withinMessage(chunk.messageId ?? this.#messageId(), []);
      case "finish":
        return this.#finish(this.#finishStatus(chunk.finishReason));
      case "abort":
        return this.#finish("aborted");
      case "error":
        return this.#finish("error", chunk.errorText);
      case "tool-approval-response":
        return this.#commit([
          approvalResponse(chunk.approvalId, chunk.approved, chunk.reason),
        ]);
      case "reset-step":
        return this.#idle({
          code: "ai-sdk-rehydrate",
          message: "The provider reset the step. Rehydrate from SDK messages.",
        });
      case "custom":
      case "file":
      case "reasoning-file":
      case "steering-message":
      case "start-step":
      case "finish-step":
      case "message-metadata":
        return this.#idle();
    }
  }

  #finishStatus(reason: string | undefined) {
    return reason === "error" && (this.#active || !this.#snapshot.error)
      ? "error"
      : "complete";
  }

  push = (chunk: UIMessageChunk): AISdkChunkResult => {
    if ("data" in chunk) {
      const event = applicationEvent(chunk.type, chunk.data);
      return event && "type" in event
        ? this.#commit([event])
        : this.#idle(event);
    }
    if ("toolCallId" in chunk) return this.#pushTool(chunk);
    if ("sourceId" in chunk) {
      const messageId = this.#messageId();
      return this.#withinMessage(
        messageId,
        sourceEvents([chunk], { messageId }, this.#parts(messageId)),
      );
    }
    if ("id" in chunk && chunk.type !== "steering-message")
      return this.#pushText(chunk);
    return this.#pushBoundary(chunk);
  };
}

/**
 * Normalize one ordered SDK chunk stream. Seed a continuation with settled
 * history to keep its cursor. Each push validates its batch before committing.
 * Keep the instance across continuation responses. Save checkpoint() with the
 * host cursor to resume in-flight parts, including IDs mapped after a collision.
 *
 * Push chunks from the trusted host transport. A wire approval response settles
 * the matching request. The SDK's local message mutations are a separate input.
 */
export function createAISdkChunkNormalizer(
  initial: AgentUiSnapshot | AISdkChunkCheckpoint | string,
) {
  const seed =
    typeof initial === "string" ? createAgentUiSnapshot(initial) : initial;
  const normalizer =
    "snapshot" in seed
      ? new ChunkNormalizer(seed.snapshot, seed.activePartIds)
      : new ChunkNormalizer(seed);
  return { checkpoint: normalizer.checkpoint, push: normalizer.push };
}
