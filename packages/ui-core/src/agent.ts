import type {
  AgentUiFoldErrorCode,
  AgentUiProblem,
  CallRef,
  Decision,
  MessageRef,
  PartRef,
} from "./agent-types";
import { applyJsonPatch, type Json, type PatchOp } from "./json-patch";

export type {
  AgentUiFoldErrorCode,
  AgentUiProblem,
  Decision,
} from "./agent-types";
export type { Json, PatchOp } from "./json-patch";

type TextPartEvent<TKind extends "reasoning" | "text"> = PartRef &
  (
    | { delta: string; type: `${TKind}.delta` }
    | { type: `${TKind}.finish` }
    | { type: `${TKind}.start` }
  );
/** How a message ends. */
export type AgentUiTerminalStatus = "aborted" | "complete" | "error";

/** What a source part carries: a title, a url, or both. */
export type AgentUiSourceDetails = {
  readonly filename?: string;
  readonly mediaType?: string;
} & (
  | { readonly title: string; readonly url?: never }
  | { readonly title?: string; readonly url: string }
);

/** Why a tool call failed, and at which stage (`input` or `output`). */
export type AgentUiToolFailure = { readonly error: AgentUiProblem } & (
  | { readonly failedInput?: Json; readonly stage: "input" }
  | { readonly stage: "output" }
);

export type AgentUiEventV1 = {
  readonly seq: number;
  readonly streamId: string;
  readonly version: 1;
} & (
  | (CallRef & AgentUiToolFailure & { type: "tool.error" })
  | (CallRef & { delta: string; type: "tool.args.delta" })
  | (CallRef & { input: Json; type: "tool.args.ready" })
  | (CallRef & { output: Json; preliminary?: boolean; type: "tool.result" })
  | (CallRef & { type: "tool.denied" })
  | (MessageRef &
      CallRef & {
        encoding?: "json" | "text";
        name: string;
        type: "tool.start";
      })
  | (MessageRef & {
      role: "assistant" | "developer" | "system" | "user";
      type: "message.start";
    })
  | (MessageRef & { status: AgentUiTerminalStatus; type: "message.finish" })
  | (PartRef & AgentUiSourceDetails & { type: "source.add" })
  | TextPartEvent<"reasoning">
  | TextPartEvent<"text">
  | {
      actions: readonly Decision["action"][];
      callId?: string;
      interruptId: string;
      prompt: string;
      type: "interrupt";
    }
  | { decision: Decision; interruptId: string; type: "resume" }
  | { error: AgentUiProblem; messageId?: string; type: "error" }
  | { ops: readonly PatchOp[]; type: "state.patch" }
  | { type: "state.snapshot"; value: Json }
);

/** A text or reasoning part, with the text received so far. */
export type AgentUiTextPart = {
  readonly kind: "reasoning" | "text";
  readonly partId: string;
  readonly streaming: boolean;
  readonly text: string;
};

/** A tool call, with the arguments received so far and its result state. */
export type AgentUiToolPart = {
  readonly argsText: string;
  readonly callId: string;
  readonly encoding?: "json" | "text";
  readonly input?: Json;
  readonly kind: "tool";
  readonly name: string;
  readonly result:
    | (AgentUiToolFailure & { readonly status: "error" })
    | { readonly output: Json; readonly status: "complete" | "preliminary" }
    | { readonly status: "denied" | "pending" };
};

export type AgentUiPart =
  | (AgentUiSourceDetails & {
      readonly kind: "source";
      readonly partId: string;
    })
  | AgentUiTextPart
  | AgentUiToolPart;

export type AgentUiMessage = {
  readonly id: string;
  readonly parts: readonly AgentUiPart[];
  readonly role: Extract<AgentUiEventV1, { type: "message.start" }>["role"];
  readonly status: "streaming" | AgentUiTerminalStatus;
};

export type AgentUiInterrupt = {
  readonly actions: readonly Decision["action"][];
  readonly callId?: string;
  readonly decision?: Readonly<Decision>;
  readonly id: string;
  readonly prompt: string;
};

export type AgentUiSnapshot = {
  readonly error?: AgentUiProblem;
  readonly interrupts: readonly AgentUiInterrupt[];
  readonly lastSeq: number;
  readonly messages: readonly AgentUiMessage[];
  readonly state: Json;
  readonly streamId: string;
};

export type FoldResult =
  | {
      error: AgentUiProblem & { code: AgentUiFoldErrorCode };
      ok: false;
      snapshot: AgentUiSnapshot;
    }
  | { ok: true; snapshot: AgentUiSnapshot };

export function createAgentUiSnapshot(streamId: string): AgentUiSnapshot {
  // eslint-disable-next-line unicorn/no-null -- JSON has a null value and no undefined value.
  return { interrupts: [], lastSeq: 0, messages: [], state: null, streamId };
}

function replaceAt<T>(
  items: readonly T[],
  index: number,
  value: T,
): readonly T[] {
  const next = [...items];
  next[index] = value;
  return next;
}

function findPart(parts: readonly AgentUiPart[], partId: string): number {
  return parts.findIndex(
    (part) => part.kind !== "tool" && part.partId === partId,
  );
}

function findCall(parts: readonly AgentUiPart[], callId: string): number {
  return parts.findIndex(
    (part) => part.kind === "tool" && part.callId === callId,
  );
}

function isPending(part: AgentUiToolPart): boolean {
  return (
    part.result.status === "pending" || part.result.status === "preliminary"
  );
}

function settleMessage(
  message: AgentUiMessage,
  status: AgentUiTerminalStatus,
  error?: AgentUiProblem,
): AgentUiMessage {
  const parts = message.parts.map((part): AgentUiPart => {
    if (part.kind === "tool") {
      if (!error || !isPending(part)) return part;
      return {
        ...part,
        result: {
          error,
          stage: part.input === undefined ? "input" : "output",
          status: "error",
        },
      };
    }
    if (part.kind === "source" || !part.streaming) return part;
    return { ...part, streaming: false };
  });
  return {
    ...message,
    parts: parts.some((part, index) => part !== message.parts[index])
      ? parts
      : message.parts,
    status,
  };
}

function hasActiveWork(message: AgentUiMessage): boolean {
  return (
    message.status === "streaming" ||
    (message.status === "complete" &&
      message.parts.some((part) => part.kind === "tool" && isPending(part)))
  );
}

function reject(
  snapshot: AgentUiSnapshot,
  code: AgentUiFoldErrorCode,
  message: string,
): FoldResult {
  return { error: { code, message }, ok: false, snapshot };
}

/** Quote a received value so an error message shows what arrived. */
function show(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "function") return "a function";
  if (value !== null && typeof value === "object") return "an object";
  return String(value);
}

const eventTypes = {
  error: 0,
  interrupt: 0,
  "message.finish": 0,
  "message.start": 0,
  "reasoning.delta": 0,
  "reasoning.finish": 0,
  "reasoning.start": 0,
  resume: 0,
  "source.add": 0,
  "state.patch": 0,
  "state.snapshot": 0,
  "text.delta": 0,
  "text.finish": 0,
  "text.start": 0,
  "tool.args.delta": 0,
  "tool.args.ready": 0,
  "tool.denied": 0,
  "tool.error": 0,
  "tool.result": 0,
  "tool.start": 0,
} satisfies Record<AgentUiEventV1["type"], 0>;

function streamingProblem(message: AgentUiMessage): string | undefined {
  return message.status === "streaming"
    ? undefined
    : `message ${show(message.id)} has status ${show(message.status)}; parts can only be added while it is "streaming". Send "message.start" with a new messageId first.`;
}

function newPartProblem(
  message: AgentUiMessage,
  partId: string,
): string | undefined {
  return (
    streamingProblem(message) ??
    (findPart(message.parts, partId) === -1
      ? undefined
      : `event.partId ${show(partId)} already exists in message ${show(message.id)}. Use a new partId for each part.`)
  );
}

function patchProblem(
  ops: readonly PatchOp[],
  reason: string,
  index?: number,
): string {
  const operation = index === undefined ? undefined : ops[index];
  return index === undefined || operation === undefined
    ? `event.ops: ${reason} Fix the operations or send "state.snapshot".`
    : `event.ops[${String(index)}] (${show(operation.op)} at ${show(operation.path)}): ${reason} Fix that operation or send "state.snapshot".`;
}

/** Fold one validated wire event. Failure and replay leave the prior snapshot intact. */
// eslint-disable-next-line max-lines-per-function -- Keep the wire transition cases together and exhaustive.
export function reduceAgentUiEvent(
  snapshot: AgentUiSnapshot,
  event: AgentUiEventV1,
): FoldResult {
  const { seq, streamId, version } = event;
  if (version !== 1) {
    return reject(
      snapshot,
      "unsupported-version",
      `event.version is ${show(version)}; this reducer accepts only version 1. Send events with "version": 1.`,
    );
  }
  if (streamId !== snapshot.streamId) {
    return reject(
      snapshot,
      "stream-mismatch",
      `event.streamId is ${show(streamId)} but this snapshot belongs to stream ${show(snapshot.streamId)}. Fold only events of that stream into it, or start another stream with createAgentUiSnapshot(${show(streamId)}).`,
    );
  }
  if (!Number.isSafeInteger(seq) || seq < 1) {
    return reject(
      snapshot,
      "invalid-sequence",
      `event.seq is ${show(seq)}; it must be a positive safe integer (1 to ${String(Number.MAX_SAFE_INTEGER)}). Number the events of a stream 1, 2, 3, ... in order.`,
    );
  }
  if (seq > snapshot.lastSeq + 1) {
    return reject(
      snapshot,
      "sequence-gap",
      `event.seq is ${String(seq)} but snapshot.lastSeq is ${String(snapshot.lastSeq)}, so the next event must have seq ${String(snapshot.lastSeq + 1)}. Fold the skipped events in order first.`,
    );
  }

  // Replay keeps the original cursor and skips lifecycle checks.
  if (seq <= snapshot.lastSeq) return { ok: true, snapshot };

  const accept = (
    changes: Partial<
      Pick<AgentUiSnapshot, "error" | "interrupts" | "messages" | "state">
    >,
  ): FoldResult => ({
    ok: true,
    snapshot: { ...snapshot, ...changes, lastSeq: seq },
  });
  const invalid = (reason: string) =>
    reject(
      snapshot,
      "invalid-transition",
      `Cannot apply ${show(event.type)}: ${reason}`,
    );
  const needsInput = (part: AgentUiToolPart): string | undefined =>
    part.input === undefined
      ? `tool call ${show(part.callId)} has no input yet. Send "tool.args.ready" before ${show(event.type)}.`
      : undefined;

  function changeMessage(
    messageId: string,
    change: (message: AgentUiMessage) => AgentUiMessage | string,
  ): FoldResult {
    const index = snapshot.messages.findIndex(
      (message) => message.id === messageId,
    );
    const current = snapshot.messages[index];
    if (!current) {
      return invalid(
        `event.messageId ${show(messageId)} matches no message in the snapshot. Send "message.start" for it first.`,
      );
    }
    const next = change(current);
    return typeof next === "string"
      ? invalid(next)
      : accept({ messages: replaceAt(snapshot.messages, index, next) });
  }

  function changeTool(
    callId: string,
    change: (part: AgentUiToolPart) => AgentUiToolPart | string,
  ): FoldResult {
    const index = snapshot.messages.findIndex(
      (message) => findCall(message.parts, callId) !== -1,
    );
    const message = snapshot.messages[index];
    const partIndex = message ? findCall(message.parts, callId) : -1;
    const part = message?.parts[partIndex];
    if (!message || part?.kind !== "tool") {
      return invalid(
        `event.callId ${show(callId)} matches no tool call. Send "tool.start" for it first.`,
      );
    }
    if (!isPending(part)) {
      return invalid(
        `tool call ${show(callId)} has status ${show(part.result.status)} and accepts no more events. Start another call with "tool.start" and a new callId.`,
      );
    }
    const next = change(part);
    if (typeof next === "string") return invalid(next);
    const updated = {
      ...message,
      parts: replaceAt(message.parts, partIndex, next),
    };
    return accept({ messages: replaceAt(snapshot.messages, index, updated) });
  }

  switch (event.type) {
    case "message.start": {
      const { messageId, role } = event;
      if (snapshot.messages.some((message) => message.id === messageId)) {
        return changeMessage(messageId, (message) => {
          if (message.status !== "complete") {
            const next =
              message.status === "streaming"
                ? 'Wait for its "message.finish" or use a new messageId.'
                : "Use a new messageId.";
            return `message ${show(messageId)} has status ${show(message.status)}; a repeated "message.start" may only reopen a "complete" message. ${next}`;
          }
          return message.role === role
            ? { ...message, status: "streaming" }
            : `event.role is ${show(role)} but message ${show(messageId)} has role ${show(message.role)}. Reopen it with the same role or use a new messageId.`;
        });
      }
      return accept({
        messages: [
          ...snapshot.messages,
          { id: messageId, parts: [], role, status: "streaming" },
        ],
      });
    }
    case "message.finish": {
      const { messageId, status } = event;
      const problem =
        status === "complete"
          ? undefined
          : {
              code: `message-${status}`,
              message:
                status === "aborted"
                  ? "Message was aborted."
                  : "Message failed.",
            };
      return changeMessage(messageId, (message) => {
        if (status === "aborted" && !hasActiveWork(message)) {
          return `message ${show(messageId)} has status ${show(message.status)} and no pending tool call, so there is nothing to abort. Abort a streaming message or one with a pending tool call.`;
        }
        if (status !== "aborted" && message.status !== "streaming") {
          return `message ${show(messageId)} has status ${show(message.status)}; event.status ${show(status)} can only finish a "streaming" message. Send "message.finish" once per message, while it streams.`;
        }
        return settleMessage(message, status, problem);
      });
    }
    case "text.start":
    case "reasoning.start": {
      const { messageId, partId } = event;
      const kind = event.type === "text.start" ? "text" : "reasoning";
      return changeMessage(
        messageId,
        (message) =>
          newPartProblem(message, partId) ?? {
            ...message,
            parts: [
              ...message.parts,
              { kind, partId, streaming: true, text: "" },
            ],
          },
      );
    }
    case "text.delta":
    case "reasoning.delta":
    case "text.finish":
    case "reasoning.finish": {
      const { messageId, partId } = event;
      const kind =
        event.type === "text.delta" || event.type === "text.finish"
          ? "text"
          : "reasoning";
      const delta =
        event.type === "text.delta" || event.type === "reasoning.delta"
          ? event.delta
          : undefined;
      return changeMessage(messageId, (message) => {
        const index = findPart(message.parts, partId);
        const part = message.parts[index];
        if (!part) {
          return `event.partId ${show(partId)} matches no part in message ${show(messageId)}. Send "${kind}.start" for it first.`;
        }
        if (part.kind !== kind) {
          return `part ${show(partId)} in message ${show(messageId)} is a ${show(part.kind)} part, not a ${show(kind)} part. Use the event type that matches its kind, or pick another partId.`;
        }
        if (!part.streaming) {
          return `part ${show(partId)} in message ${show(messageId)} has already finished. Open another part with "${kind}.start" and a new partId.`;
        }
        const next =
          delta === undefined
            ? { ...part, streaming: false }
            : { ...part, text: part.text + delta };
        return { ...message, parts: replaceAt(message.parts, index, next) };
      });
    }
    case "source.add": {
      const { filename, mediaType, messageId, partId, title, url } = event;
      return changeMessage(messageId, (message) => {
        const problem = newPartProblem(message, partId);
        if (problem) return problem;
        const part: AgentUiPart = {
          kind: "source",
          partId,
          ...(url === undefined
            ? { title }
            : { url, ...(title === undefined ? {} : { title }) }),
          ...(filename === undefined ? {} : { filename }),
          ...(mediaType === undefined ? {} : { mediaType }),
        };
        return { ...message, parts: [...message.parts, part] };
      });
    }
    case "tool.start": {
      const { callId, encoding, messageId, name } = event;
      if (
        snapshot.messages.some(
          (message) => findCall(message.parts, callId) !== -1,
        )
      ) {
        return invalid(
          `event.callId ${show(callId)} is already used by a tool call. Use a new callId for each call.`,
        );
      }
      return changeMessage(messageId, (message) => {
        const problem = streamingProblem(message);
        if (problem) return problem;
        const part: AgentUiToolPart = {
          argsText: "",
          callId,
          kind: "tool",
          name,
          result: { status: "pending" },
          ...(encoding === undefined ? {} : { encoding }),
        };
        return { ...message, parts: [...message.parts, part] };
      });
    }
    case "tool.args.delta":
      return changeTool(event.callId, (part) =>
        part.input === undefined
          ? { ...part, argsText: part.argsText + event.delta }
          : `tool call ${show(part.callId)} already has its input. Send argument deltas before "tool.args.ready".`,
      );
    case "tool.args.ready":
      return changeTool(event.callId, (part) =>
        part.input === undefined
          ? { ...part, input: event.input }
          : `tool call ${show(part.callId)} already has its input. Send "tool.args.ready" once per call.`,
      );
    case "tool.result":
      return changeTool(
        event.callId,
        (part) =>
          needsInput(part) ?? {
            ...part,
            result: {
              output: event.output,
              status: event.preliminary ? "preliminary" : "complete",
            },
          },
      );
    case "tool.denied":
      return changeTool(
        event.callId,
        (part) => needsInput(part) ?? { ...part, result: { status: "denied" } },
      );
    case "tool.error": {
      const failedInput =
        event.stage === "input" ? event.failedInput : undefined;
      return changeTool(event.callId, (part) => {
        const hasInput = part.input !== undefined;
        if (event.stage === "input" && hasInput) {
          return `event.stage is "input" but tool call ${show(part.callId)} already has its input. Use stage "output".`;
        }
        if (event.stage === "output" && !hasInput) {
          return `event.stage is "output" but tool call ${show(part.callId)} has no input yet. Use stage "input", or send "tool.args.ready" first.`;
        }
        return {
          ...part,
          result: {
            error: event.error,
            stage: event.stage,
            status: "error",
            ...(failedInput === undefined ? {} : { failedInput }),
          },
        };
      });
    }
    case "state.snapshot":
      return accept({ state: event.value });
    case "state.patch": {
      const result = applyJsonPatch(snapshot.state, event.ops);
      return result.ok
        ? accept({ state: result.value })
        : reject(
            snapshot,
            "invalid-patch",
            patchProblem(event.ops, result.message, result.index),
          );
    }
    case "interrupt": {
      const { actions, callId, interruptId, prompt } = event;
      if (
        snapshot.interrupts.some((interrupt) => interrupt.id === interruptId)
      ) {
        return invalid(
          `event.interruptId ${show(interruptId)} already exists. Use a new interruptId for each interrupt.`,
        );
      }
      if (
        callId !== undefined &&
        !snapshot.messages.some(
          (message) => findCall(message.parts, callId) !== -1,
        )
      ) {
        return invalid(
          `event.callId ${show(callId)} matches no tool call. Send "tool.start" for it first, or omit callId.`,
        );
      }
      const interrupt = {
        actions,
        id: interruptId,
        prompt,
        ...(callId === undefined ? {} : { callId }),
      };
      return accept({ interrupts: [...snapshot.interrupts, interrupt] });
    }
    case "resume": {
      const index = snapshot.interrupts.findIndex(
        (interrupt) => interrupt.id === event.interruptId,
      );
      const interrupt = snapshot.interrupts[index];
      if (!interrupt) {
        return invalid(
          `event.interruptId ${show(event.interruptId)} matches no interrupt. Send "interrupt" for it first.`,
        );
      }
      if (interrupt.decision) {
        return invalid(
          `interrupt ${show(interrupt.id)} already has a decision (${show(interrupt.decision.action)}). Send "resume" once per interrupt.`,
        );
      }
      if (!interrupt.actions.includes(event.decision.action)) {
        const offered =
          interrupt.actions.length === 0
            ? "this interrupt offers no actions"
            : `use one of ${interrupt.actions.join(", ")}`;
        return invalid(
          `event.decision.action ${show(event.decision.action)} is not allowed for interrupt ${show(interrupt.id)}; ${offered}.`,
        );
      }
      return accept({
        interrupts: replaceAt(snapshot.interrupts, index, {
          ...interrupt,
          decision: event.decision,
        }),
      });
    }
    case "error": {
      const { error, messageId } = event;
      if (messageId !== undefined) {
        const index = snapshot.messages.findIndex(
          (message) => message.id === messageId,
        );
        const message = snapshot.messages[index];
        if (!message) {
          return invalid(
            `event.messageId ${show(messageId)} matches no message in the snapshot. Omit messageId to fail every active message, or use the id of one.`,
          );
        }
        if (!hasActiveWork(message)) {
          return invalid(
            `message ${show(messageId)} has status ${show(message.status)} and no pending tool call, so there is no work to fail. Omit messageId, or name a streaming message or a "complete" message with a pending tool call.`,
          );
        }
        return accept({
          error,
          messages: replaceAt(
            snapshot.messages,
            index,
            settleMessage(message, "error", error),
          ),
        });
      }
      const messages = snapshot.messages.map((message) =>
        hasActiveWork(message)
          ? settleMessage(message, "error", error)
          : message,
      );
      return accept({
        error,
        messages: messages.some(
          (message, index) => message !== snapshot.messages[index],
        )
          ? messages
          : snapshot.messages,
      });
    }
    default: {
      const unhandled: { type: string } = event satisfies never;
      return reject(
        snapshot,
        "unsupported-event",
        `event.type is ${show(unhandled.type)}, which is not an AgentUiEventV1 type. Use one of ${Object.keys(eventTypes).join(", ")}.`,
      );
    }
  }
}

export {
  type StreamedProps,
  type StreamedTextData,
  type StreamedToolData,
  type TextDisplayData,
  textPartialKeys,
  type ToolDisplayData,
  toolPartialKeys,
} from "./streamed-props";
