import { applyJsonPatch, type Json, type PatchOp } from "./json-patch";

export type { Json, PatchOp } from "./json-patch";

type MessageRef = { messageId: string };
type PartRef = MessageRef & { partId: string };
type CallRef = { callId: string };

export type Decision =
  | { action: "approve" | "cancel" | "deny"; reason?: string }
  | { action: "edit"; input: Json }
  | { action: "retry" };

export type AgentUiProblem = {
  readonly code?: string;
  readonly message: string;
};

type TextPartEvent<TKind extends "reasoning" | "text"> = PartRef &
  (
    | { delta: string; type: `${TKind}.delta` }
    | { type: `${TKind}.finish` }
    | { type: `${TKind}.start` }
  );
type Terminal = "aborted" | "complete" | "error";

type SourceDetails = {
  readonly filename?: string;
  readonly mediaType?: string;
} & (
  | { readonly title: string; readonly url?: never }
  | { readonly title?: string; readonly url: string }
);

type ToolFailure = { readonly error: AgentUiProblem } & (
  | { readonly failedInput?: Json; readonly stage: "input" }
  | { readonly stage: "output" }
);

export type AgentUiEventV1 = {
  readonly seq: number;
  readonly streamId: string;
  readonly version: 1;
} & (
  | (CallRef & ToolFailure & { type: "tool.error" })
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
  | (MessageRef & { status: Terminal; type: "message.finish" })
  | (PartRef & SourceDetails & { type: "source.add" })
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

type StreamedPart = {
  readonly kind: "reasoning" | "text";
  readonly partId: string;
  readonly streaming: boolean;
  readonly text: string;
};

type ToolPart = {
  readonly argsText: string;
  readonly callId: string;
  readonly encoding?: "json" | "text";
  readonly input?: Json;
  readonly kind: "tool";
  readonly name: string;
  readonly result:
    | (ToolFailure & { readonly status: "error" })
    | { readonly output: Json; readonly status: "complete" | "preliminary" }
    | { readonly status: "denied" | "pending" };
};

export type AgentUiPart =
  | (SourceDetails & { readonly kind: "source"; readonly partId: string })
  | StreamedPart
  | ToolPart;

export type AgentUiMessage = {
  readonly id: string;
  readonly parts: readonly AgentUiPart[];
  readonly role: Extract<AgentUiEventV1, { type: "message.start" }>["role"];
  readonly status: "streaming" | Terminal;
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
  | { error: AgentUiProblem; ok: false; snapshot: AgentUiSnapshot }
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

function isPending(part: ToolPart): boolean {
  return (
    part.result.status === "pending" || part.result.status === "preliminary"
  );
}

function settleMessage(
  message: AgentUiMessage,
  status: Terminal,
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
  code: string,
  message: string,
): FoldResult {
  return { error: { code, message }, ok: false, snapshot };
}

/** Fold one validated wire event. Failure and replay leave the prior snapshot intact. */
// eslint-disable-next-line max-lines-per-function -- Keep the wire transition cases together and exhaustive.
export function reduceAgentUiEvent(
  snapshot: AgentUiSnapshot,
  event: AgentUiEventV1,
): FoldResult {
  if (event.version !== 1) {
    return reject(
      snapshot,
      "unsupported-version",
      "Expected agent event version 1.",
    );
  }
  if (event.streamId !== snapshot.streamId) {
    return reject(
      snapshot,
      "stream-mismatch",
      "Event belongs to a different stream.",
    );
  }
  if (!Number.isSafeInteger(event.seq) || event.seq < 1) {
    return reject(
      snapshot,
      "invalid-sequence",
      "Event sequence must be a positive safe integer.",
    );
  }
  if (event.seq > snapshot.lastSeq + 1) {
    return reject(
      snapshot,
      "sequence-gap",
      `Expected sequence ${String(snapshot.lastSeq + 1)}, received ${String(event.seq)}.`,
    );
  }

  // Replay keeps the original cursor and skips lifecycle checks.
  if (event.seq <= snapshot.lastSeq) return { ok: true, snapshot };

  const accept = (
    changes: Partial<
      Pick<AgentUiSnapshot, "error" | "interrupts" | "messages" | "state">
    >,
  ): FoldResult => ({
    ok: true,
    snapshot: { ...snapshot, ...changes, lastSeq: event.seq },
  });
  const invalid = () =>
    reject(
      snapshot,
      "invalid-transition",
      `Cannot apply "${event.type}" to the current snapshot.`,
    );

  function changeMessage(
    messageId: string,
    change: (message: AgentUiMessage) => AgentUiMessage | undefined,
  ): FoldResult {
    const index = snapshot.messages.findIndex(
      (message) => message.id === messageId,
    );
    const current = snapshot.messages[index];
    const next = current && change(current);
    return next
      ? accept({ messages: replaceAt(snapshot.messages, index, next) })
      : invalid();
  }

  function changeTool(
    callId: string,
    change: (part: ToolPart) => ToolPart | undefined,
  ): FoldResult {
    const index = snapshot.messages.findIndex(
      (message) => findCall(message.parts, callId) !== -1,
    );
    const message = snapshot.messages[index];
    if (!message) return invalid();
    const partIndex = findCall(message.parts, callId);
    const part = message.parts[partIndex];
    if (part?.kind !== "tool" || !isPending(part)) return invalid();
    const next = change(part);
    if (!next) return invalid();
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
        return changeMessage(messageId, (message) =>
          message.status === "complete" && message.role === role
            ? { ...message, status: "streaming" }
            : undefined,
        );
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
      return changeMessage(messageId, (message) =>
        (
          status === "aborted"
            ? hasActiveWork(message)
            : message.status === "streaming"
        )
          ? settleMessage(message, status, problem)
          : undefined,
      );
    }
    case "text.start":
    case "reasoning.start": {
      const { messageId, partId } = event;
      const kind = event.type === "text.start" ? "text" : "reasoning";
      return changeMessage(messageId, (message) => {
        if (
          message.status !== "streaming" ||
          findPart(message.parts, partId) !== -1
        )
          return;
        return {
          ...message,
          parts: [
            ...message.parts,
            { kind, partId, streaming: true, text: "" },
          ],
        };
      });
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
        if (part?.kind !== kind || !part.streaming) return;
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
        if (
          message.status !== "streaming" ||
          findPart(message.parts, partId) !== -1
        )
          return;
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
      )
        return invalid();
      return changeMessage(messageId, (message) => {
        if (message.status !== "streaming") return;
        const part: ToolPart = {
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
          : undefined,
      );
    case "tool.args.ready":
      return changeTool(event.callId, (part) =>
        part.input === undefined ? { ...part, input: event.input } : undefined,
      );
    case "tool.result":
      return changeTool(event.callId, (part) =>
        part.input === undefined
          ? undefined
          : {
              ...part,
              result: {
                output: event.output,
                status: event.preliminary ? "preliminary" : "complete",
              },
            },
      );
    case "tool.denied":
      return changeTool(event.callId, (part) =>
        part.input === undefined
          ? undefined
          : {
              ...part,
              result: { status: "denied" },
            },
      );
    case "tool.error": {
      const failedInput =
        event.stage === "input" ? event.failedInput : undefined;
      return changeTool(event.callId, (part) =>
        (event.stage === "input") === (part.input === undefined)
          ? {
              ...part,
              result: {
                error: event.error,
                stage: event.stage,
                status: "error",
                ...(failedInput === undefined ? {} : { failedInput }),
              },
            }
          : undefined,
      );
    }
    case "state.snapshot":
      return accept({ state: event.value });
    case "state.patch": {
      const result = applyJsonPatch(snapshot.state, event.ops);
      return result.ok
        ? accept({ state: result.value })
        : reject(snapshot, "invalid-patch", result.message);
    }
    case "interrupt": {
      const { actions, callId, interruptId, prompt } = event;
      if (snapshot.interrupts.some((interrupt) => interrupt.id === interruptId))
        return invalid();
      if (
        callId !== undefined &&
        !snapshot.messages.some(
          (message) => findCall(message.parts, callId) !== -1,
        )
      ) {
        return invalid();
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
      if (
        !interrupt ||
        interrupt.decision ||
        !interrupt.actions.includes(event.decision.action)
      )
        return invalid();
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
        if (!message || !hasActiveWork(message)) return invalid();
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
        `Unsupported agent event "${unhandled.type}".`,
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
