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
  applySourceEvents,
  approvalResponse,
  type EventBody,
  type PreparedSource,
  prepareSource,
  readCitations,
} from "./events";
import { type PartIdBinding, PartIds } from "./part-ids";

export type AISdkChunkResult = {
  events: readonly AgentUiEventV1[];
  /** Source conflicts leave committed events valid. */
  problem?: AgentUiProblem;
  snapshot: AgentUiSnapshot;
};

/** The frame, part IDs, reported source conflicts, and pending citations. */
export type AISdkChunkCheckpoint = {
  readonly citations?: readonly (readonly [
    string,
    readonly PreparedSource[],
  ])[];
  readonly partIds: readonly (readonly [string, readonly PartIdBinding[]])[];
  readonly snapshot: AgentUiSnapshot;
  readonly sourceConflicts?: readonly (readonly [string, readonly string[]])[];
};

type SourceChunk = Extract<UIMessageChunk, { sourceId: string }>;
type DataChunk = Extract<UIMessageChunk, { data: unknown }>;
type BoundaryChunk = Exclude<
  UIMessageChunk,
  DataChunk | SourceChunk | TextChunk | ToolChunk
>;

const resetStepProblem: AgentUiProblem = {
  code: "ai-sdk-rehydrate",
  message: "The provider reset the step. Rehydrate from SDK messages.",
};

class ChunkNormalizer {
  #snapshot: AgentUiSnapshot;
  #active: string | undefined;
  readonly #citations: Map<string, readonly PreparedSource[]>;
  readonly #partIds: Map<string, PartIds>;

  constructor(snapshot: AgentUiSnapshot, checkpoint?: AISdkChunkCheckpoint) {
    this.#snapshot = snapshot;
    const message = snapshot.messages.find(
      (message) =>
        message.role === "assistant" && message.status === "streaming",
    );
    this.#active = message?.id;
    this.#citations = new Map(checkpoint?.citations);
    const bindings = new Map(checkpoint?.partIds);
    const conflicts = new Map(checkpoint?.sourceConflicts);
    this.#partIds = new Map(
      snapshot.messages.map(({ id, parts }) => [
        id,
        PartIds.fromParts(parts, bindings.get(id), conflicts.get(id)),
      ]),
    );
  }

  checkpoint = (): AISdkChunkCheckpoint => ({
    citations: [...this.#citations],
    partIds: Array.from(this.#partIds, ([id, ids]) => [id, ids.checkpoint()]),
    snapshot: this.#snapshot,
    sourceConflicts: [...this.#partIds].flatMap(([id, ids]) =>
      ids.sourceConflicts.size > 0 ? [[id, [...ids.sourceConflicts]]] : [],
    ),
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

  #withPartIds(messageId: string, apply: (ids: PartIds) => AISdkChunkResult) {
    const ids = this.#partIds.get(messageId) ?? new PartIds();
    const size = ids.size;
    const result = apply(ids);
    if (result.events.length === 0) ids.rollback(size);
    else if (ids.size !== size) this.#partIds.set(messageId, ids);
    return result;
  }

  #withSources(
    messageId: string,
    sources: readonly PreparedSource[],
    apply: (events: readonly EventBody[]) => AISdkChunkResult,
  ) {
    const current = this.#partIds.get(messageId);
    const ids = current ?? new PartIds();
    const result = applySourceEvents(sources, { ids, messageId }, apply);
    if (!current && ids.size > 0) this.#partIds.set(messageId, ids);
    return result;
  }

  #finishMessage(events: readonly EventBody[]) {
    if (this.#citations.size === 0) return this.#commit(events);
    const message = this.#snapshot.messages.find(
      ({ id }) => id === this.#active,
    );
    if (!message) return this.#commit(events);
    const citations = message.parts.flatMap((part) =>
      part.kind === "text" ? (this.#citations.get(part.partId) ?? []) : [],
    );
    return this.#withSources(message.id, citations, (sources) => {
      const result = this.#commit([...sources, ...events]);
      if (!result.problem) this.#citations.clear();
      return result;
    });
  }

  #withinMessage(messageId: string, events: readonly EventBody[]) {
    if (this.#active === messageId) return this.#commit(events);
    const start: EventBody = {
      messageId,
      role: "assistant",
      type: "message.start",
    };
    const result = this.#finishMessage([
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
    if (result.events.length > 0) {
      this.#active = messageId;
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
        ? this.#finishMessage([
            {
              error: { message },
              ...(messageId === undefined ? {} : { messageId }),
              type: "error",
            },
          ])
        : this.#finishMessage(
            messageId === undefined
              ? []
              : [{ messageId, status, type: "message.finish" }],
          );
    if (result.events.length > 0) {
      this.#active = undefined;
    }
    return result;
  }

  #pushTool(chunk: ToolChunk) {
    const messageId = this.#messageId();
    const { toolCallId } = chunk;
    if ("toolName" in chunk) {
      return this.#withPartIds(messageId, (ids) => {
        const existing = ids.get("tool", toolCallId);
        const callId = existing ?? ids.allocate("tool", toolCallId);
        return this.#withinMessage(
          messageId,
          namedToolEvents(chunk, { callId, messageId }, existing !== undefined),
        );
      });
    }
    const callId = this.#partIds.get(messageId)?.get("tool", toolCallId);
    const tool =
      callId === undefined
        ? undefined
        : findTool(this.#snapshot, { callId, messageId });
    return tool
      ? this.#commit([toolEvent(chunk, tool)])
      : this.#idle({
          code: "unknown-ai-sdk-tool",
          message: `Unknown tool call "${toolCallId}".`,
        });
  }

  #pushText(chunk: TextChunk) {
    const messageId = this.#messageId();
    const kind = chunk.type.startsWith("text-") ? "text" : "reasoning";
    return this.#withPartIds(messageId, (ids) => {
      const current = ids.get(kind, chunk.id);
      const start = chunk.type.endsWith("-start");
      if (start && current !== undefined) {
        return this.#idle({
          code: "duplicate-ai-sdk-part",
          message: `Part "${chunk.id}" has already started in this message.`,
        });
      }
      const partId = start ? ids.allocate(kind, chunk.id) : current;
      if (partId === undefined) {
        return this.#idle({
          code: "unknown-ai-sdk-part",
          message: `Unknown ${kind} part "${chunk.id}".`,
        });
      }
      const result = this.#withinMessage(messageId, [
        textEvent(chunk, messageId, partId),
      ]);
      const citations =
        !result.problem && chunk.type === "text-end"
          ? readCitations(chunk.citations)
          : [];
      if (citations.length > 0) this.#citations.set(partId, citations);
      return result;
    });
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
        return this.#idle(resetStepProblem);
      case "custom":
      case "file":
      case "reasoning-file":
      case "steering-message":
      case "message-metadata":
      case "start-step":
      case "finish-step":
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
      return this.#withSources(messageId, [prepareSource(chunk)], (events) =>
        this.#withinMessage(messageId, events),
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
      ? new ChunkNormalizer(seed.snapshot, seed)
      : new ChunkNormalizer(seed);
  return { checkpoint: normalizer.checkpoint, push: normalizer.push };
}
