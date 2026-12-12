import {
  type AgentUiEventV1,
  type AgentUiProblem,
  type AgentUiSnapshot,
  type Json,
  type PatchOp,
  reduceAgentUiEvent,
} from "@vllnt/ui-core/agent";
import type { UIMessageChunk } from "ai";

import { type PartIds, sourceKey } from "./part-ids";

type WithoutEnvelope<TEvent> = TEvent extends AgentUiEventV1
  ? Omit<TEvent, "seq" | "streamId" | "version">
  : never;

export type EventBody = WithoutEnvelope<AgentUiEventV1>;
type Source = Extract<UIMessageChunk, { sourceId: string }>;

export function allocateId(
  id: string,
  used: ReadonlySet<string>,
  seq: number,
): string {
  return used.has(id) ? allocateId(`${id}:${String(seq)}`, used, seq + 1) : id;
}

export function applyEvents(
  snapshot: AgentUiSnapshot,
  bodies: readonly EventBody[],
): {
  events: AgentUiEventV1[];
  problem?: AgentUiProblem;
  snapshot: AgentUiSnapshot;
} {
  const events: AgentUiEventV1[] = [];
  return bodies.reduce<{
    events: AgentUiEventV1[];
    problem?: AgentUiProblem;
    snapshot: AgentUiSnapshot;
  }>(
    (current, body) => {
      if (current.problem) return current;
      const event: AgentUiEventV1 = {
        ...body,
        seq: current.snapshot.lastSeq + 1,
        streamId: snapshot.streamId,
        version: 1,
      };
      const result = reduceAgentUiEvent(current.snapshot, event);
      if (!result.ok) return { events: [], problem: result.error, snapshot };
      events.push(event);
      return { events, snapshot: result.snapshot };
    },
    { events, snapshot },
  );
}

function plainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || !value) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || !prototype;
}

function copyJson(value: unknown, ancestors = new Set<object>()): Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) {
    return value;
  }
  if ((!Array.isArray(value) && !plainObject(value)) || ancestors.has(value)) {
    throw new TypeError("Expected plain JSON.");
  }
  ancestors.add(value);
  try {
    return Array.isArray(value)
      ? Array.from(value, (item: unknown) => copyJson(item, ancestors))
      : Object.fromEntries(
          Object.keys(value).map((key) => {
            const property = Object.getOwnPropertyDescriptor(value, key);
            if (!property || !("value" in property)) {
              throw new TypeError("Expected a JSON data property.");
            }
            return [key, copyJson(property.value, ancestors)];
          }),
        );
  } finally {
    ancestors.delete(value);
  }
}

export function jsonValue(value: unknown): Json | undefined {
  try {
    return copyJson(value);
  } catch {
    return undefined;
  }
}

function sourceUrl(url: string, title?: string) {
  const fallback = { title: title || "Source" };
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:"
      ? { ...(title === undefined ? {} : { title }), url }
      : fallback;
  } catch {
    return fallback;
  }
}

function sourceDetails(source: Source) {
  if (source.type === "source-url") {
    const { title, url } = source;
    return sourceUrl(url, title);
  }
  const { filename, mediaType, title } = source;
  return { ...(filename === undefined ? {} : { filename }), mediaType, title };
}

export type PreparedSource = {
  readonly details: ReturnType<typeof sourceDetails>;
  readonly key: string;
  readonly sourceId: string;
};

export function prepareSource(source: Source): PreparedSource {
  return {
    details: sourceDetails(source),
    key: sourceKey(source),
    sourceId: source.sourceId,
  };
}

function sourceEvents(
  sources: readonly PreparedSource[],
  { ids, messageId }: { ids: PartIds; messageId: string },
) {
  const conflicts = new Map<string, string>();
  const events = sources.flatMap(({ details, key, sourceId }): EventBody[] => {
    if (ids.get("source", sourceId) !== undefined) {
      if (ids.sourceKey(sourceId) !== key) {
        const conflict = JSON.stringify([sourceId, key]);
        if (!ids.sourceConflicts.has(conflict))
          conflicts.set(conflict, sourceId);
      }
      return [];
    }
    const partId = ids.allocate("source", sourceId, key);
    return [{ messageId, partId, ...details, type: "source.add" }];
  });
  return { conflicts, events };
}

/** Accept sources in canonical order, keeping the first content for each wire ID. */
export function applySourceEvents<T extends { problem?: AgentUiProblem }>(
  sources: readonly PreparedSource[],
  context: { ids: PartIds; messageId: string },
  apply: (events: readonly EventBody[]) => T,
): T {
  const { ids, messageId } = context;
  const size = ids.size;
  const { conflicts, events } = sourceEvents(sources, context);
  const result = apply(events);
  if (result.problem) {
    ids.rollback(size);
    return result;
  }
  if (conflicts.size === 0) return result;
  conflicts.forEach((_, conflict) => ids.sourceConflicts.add(conflict));
  return {
    ...result,
    problem: {
      code: "conflicting-ai-sdk-source",
      message: Array.from(
        conflicts.values(),
        (id) => `Conflicting source "${id}" in message "${messageId}".`,
      ).join(" "),
    },
  };
}

function citationSource(citation: unknown): Source | undefined {
  if (!plainObject(citation) || !plainObject(citation.source)) return undefined;
  const { filename, id, mediaType, sourceType, title, type, url } =
    citation.source;
  if (type !== "source" || typeof id !== "string" || id.trim() === "")
    return undefined;
  if (sourceType === "url" && typeof url === "string") {
    return {
      ...(typeof title === "string" ? { title } : {}),
      sourceId: id,
      type: "source-url",
      url,
    };
  }
  if (
    sourceType === "document" &&
    typeof mediaType === "string" &&
    typeof title === "string"
  ) {
    return {
      ...(typeof filename === "string" ? { filename } : {}),
      mediaType,
      sourceId: id,
      title,
      type: "source-document",
    };
  }
  return undefined;
}

export function readCitations(citations: unknown): PreparedSource[] {
  if (!Array.isArray(citations)) return [];
  return Array.from(citations, citationSource).flatMap((source) => {
    if (source === undefined) return [];
    const candidate = prepareSource(source);
    return source.type === "source-url" && !("url" in candidate.details)
      ? []
      : [candidate];
  });
}

export function toolResult(
  callId: string,
  value: unknown,
  preliminary?: boolean,
): EventBody {
  const output = jsonValue(value);
  return {
    callId,
    output: output === undefined ? "Tool output is unavailable." : output,
    ...(preliminary && { preliminary: true }),
    type: "tool.result",
  };
}

export function approvalRequest(
  { callId, interruptId }: { callId: string; interruptId: string },
  toolName: string,
  reason?: string,
): EventBody {
  return {
    actions: ["approve", "deny"],
    callId,
    interruptId,
    prompt: reason || `Approve ${toolName}?`,
    type: "interrupt",
  };
}

export function approvalResponse(
  interruptId: string,
  approved: boolean,
  reason?: string,
): EventBody {
  return {
    decision: {
      action: approved ? "approve" : "deny",
      ...(reason === undefined ? {} : { reason }),
    },
    interruptId,
    type: "resume",
  };
}

function parsePatchOp(value: unknown): PatchOp | undefined {
  if (!plainObject(value) || typeof value.path !== "string") return undefined;
  const { from, op, path } = value;
  switch (op) {
    case "add":
    case "replace":
    case "test": {
      const payload = jsonValue(value.value);
      return payload === undefined ? undefined : { op, path, value: payload };
    }
    case "copy":
    case "move":
      return typeof from === "string" ? { from, op, path } : undefined;
    case "remove":
      return { op, path };
    default:
      return undefined;
  }
}

function parseApprovalAck(data: unknown): EventBody | undefined {
  if (
    !plainObject(data) ||
    typeof data.id !== "string" ||
    typeof data.approved !== "boolean" ||
    (data.reason !== undefined && typeof data.reason !== "string")
  )
    return undefined;
  return approvalResponse(data.id, data.approved, data.reason);
}

export function applicationEvent(
  type: string,
  data: unknown,
): AgentUiProblem | EventBody | undefined {
  switch (type) {
    case "data-agent-state-snapshot": {
      const value = jsonValue(data);
      if (value !== undefined) return { type: "state.snapshot", value };

      break;
    }
    case "data-agent-state-patch":
      if (Array.isArray(data)) {
        const ops = Array.from(data, parsePatchOp);
        if (ops.every((op) => op !== undefined))
          return { ops, type: "state.patch" };
      }

      break;

    case "data-agent-approval-ack": {
      const event = parseApprovalAck(data);
      if (event) return event;

      break;
    }
    default:
      return undefined;
  }
  return { code: "invalid-ai-sdk-data", message: `Invalid ${type} payload.` };
}
