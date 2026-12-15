import { describe, expect, it } from "vitest";

import {
  type AgentUiEventV1,
  type AgentUiFoldErrorCode,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
  reduceAgentUiEvent,
} from "./agent";

type Body<TEvent> = TEvent extends AgentUiEventV1
  ? Omit<TEvent, "seq" | "streamId" | "version">
  : never;
type EventBody = Body<AgentUiEventV1>;
type Row = {
  readonly code: AgentUiFoldErrorCode;
  readonly event: AgentUiEventV1 | EventBody;
  readonly message: string;
  readonly name: string;
  readonly setup?: readonly EventBody[];
};

const streamId = "conversation";
const messageId = "m";
const start = { messageId, role: "assistant", type: "message.start" } as const;
const finish = {
  messageId,
  status: "complete",
  type: "message.finish",
} as const;
const textStart = { messageId, partId: "p", type: "text.start" } as const;
const textDelta = {
  delta: "hi",
  messageId,
  partId: "p",
  type: "text.delta",
} as const;
const textFinish = { messageId, partId: "p", type: "text.finish" } as const;
const toolStart = {
  callId: "c",
  messageId,
  name: "search",
  type: "tool.start",
} as const;
const argumentsDelta = {
  callId: "c",
  delta: "{}",
  type: "tool.args.delta",
} as const;
const argumentsReady = {
  callId: "c",
  input: {},
  type: "tool.args.ready",
} as const;
const toolResult = {
  callId: "c",
  output: "done",
  type: "tool.result",
} as const;
const interrupt = {
  actions: ["approve", "deny"],
  interruptId: "i",
  prompt: "Run it?",
  type: "interrupt",
} as const;
const resume = {
  decision: { action: "approve" },
  interruptId: "i",
  type: "resume",
} as const;
const problem = { message: "boom" } as const;

function wire(body: EventBody, seq: number): AgentUiEventV1 {
  return { seq, streamId, version: 1, ...body };
}

function snapshotAfter(setup: readonly EventBody[]): AgentUiSnapshot {
  return setup.reduce((current, body, index) => {
    const result = reduceAgentUiEvent(current, wire(body, index + 1));
    if (!result.ok) {
      throw new Error(
        `Setup event ${String(index + 1)}: ${result.error.message}`,
      );
    }
    return result.snapshot;
  }, createAgentUiSnapshot(streamId));
}

const closed = (type: string) =>
  `Cannot apply "${type}": message "m" has status "complete"; parts can only be added while it is "streaming". Send "message.start" with a new messageId first.`;
const duplicatePart = (type: string) =>
  `Cannot apply "${type}": event.partId "p" already exists in message "m". Use a new partId for each part.`;
const noInput = (type: string) =>
  `Cannot apply "${type}": tool call "c" has no input yet. Send "tool.args.ready" before "${type}".`;
const badSeq = (value: string) =>
  `event.seq is ${value}; it must be a positive safe integer (1 to 9007199254740991). Number the events of a stream 1, 2, 3, ... in order.`;

const eventTypes =
  "error, interrupt, message.finish, message.start, reasoning.delta, reasoning.finish, reasoning.start, resume, source.add, state.patch, state.snapshot, text.delta, text.finish, text.start, tool.args.delta, tool.args.ready, tool.denied, tool.error, tool.result, tool.start";

const rows: readonly Row[] = [
  {
    code: "unsupported-version",
    event: Object.assign(wire(start, 1), { version: 2 }),
    message:
      'event.version is 2; this reducer accepts only version 1. Send events with "version": 1.',
    name: "an event version other than 1",
  },
  {
    code: "unsupported-event",
    event: Object.assign(wire(start, 1), { type: "future.start" }),
    message: `event.type is "future.start", which is not an AgentUiEventV1 type. Use one of ${eventTypes}.`,
    name: "an unknown event type",
  },
  {
    code: "unsupported-event",
    event: Object.assign(wire(start, 1), { type: {} }),
    message: `event.type is an object, which is not an AgentUiEventV1 type. Use one of ${eventTypes}.`,
    name: "an event type that is an object",
  },
  {
    code: "unsupported-event",
    event: Object.assign(wire(start, 1), { type: undefined }),
    message: `event.type is missing, which is not an AgentUiEventV1 type. Use one of ${eventTypes}.`,
    name: "an event with no type",
  },
  {
    code: "unsupported-event",
    event: Object.assign(wire(start, 1), { type: ["message.start"] }),
    message: `event.type is a list of 1 item, which is not an AgentUiEventV1 type. Use one of ${eventTypes}.`,
    name: "an event type that is a list",
  },
  {
    code: "stream-mismatch",
    event: Object.assign(wire(start, 1), { streamId: "other" }),
    message:
      'event.streamId is "other" but this snapshot belongs to stream "conversation". Fold only events of that stream into it, or start another stream with createAgentUiSnapshot("other").',
    name: "an event of another stream",
  },
  {
    code: "invalid-sequence",
    event: Object.assign(wire(start, 1), { seq: 0 }),
    message: badSeq("0"),
    name: "a sequence below 1",
  },
  {
    code: "invalid-sequence",
    event: Object.assign(wire(start, 1), { seq: 1.5 }),
    message: badSeq("1.5"),
    name: "a fractional sequence",
  },
  {
    code: "invalid-sequence",
    event: Object.assign(wire(start, 1), { seq: Number.NaN }),
    message: badSeq("NaN"),
    name: "a NaN sequence",
  },
  {
    code: "invalid-sequence",
    event: Object.assign(wire(start, 1), { seq: Number.MAX_SAFE_INTEGER + 1 }),
    message: badSeq("9007199254740992"),
    name: "a sequence beyond the safe integers",
  },
  {
    code: "sequence-gap",
    event: wire(textDelta, 3),
    message:
      "event.seq is 3 but snapshot.lastSeq is 1, so the next event must have seq 2. Fold the skipped events in order first.",
    name: "a skipped sequence",
    setup: [start],
  },
  {
    code: "invalid-transition",
    event: textStart,
    message:
      'Cannot apply "text.start": event.messageId "m" matches no message in the snapshot. Send "message.start" for it first.',
    name: "a part for an unknown message",
  },
  {
    code: "invalid-transition",
    event: start,
    message:
      'Cannot apply "message.start": message "m" has status "streaming"; a repeated "message.start" may only reopen a "complete" message. Wait for its "message.finish" or use a new messageId.',
    name: "a message.start for a streaming message",
    setup: [start],
  },
  {
    code: "invalid-transition",
    event: start,
    message:
      'Cannot apply "message.start": message "m" has status "aborted"; a repeated "message.start" may only reopen a "complete" message. Use a new messageId.',
    name: "a message.start for an aborted message",
    setup: [start, { ...finish, status: "aborted" }],
  },
  {
    code: "invalid-transition",
    event: start,
    message:
      'Cannot apply "message.start": message "m" has status "error"; a repeated "message.start" may only reopen a "complete" message. Use a new messageId.',
    name: "a message.start for a failed message",
    setup: [start, { error: problem, messageId, type: "error" }],
  },
  {
    code: "invalid-transition",
    event: { ...start, role: "user" },
    message:
      'Cannot apply "message.start": event.role is "user" but message "m" has role "assistant". Reopen it with the same role or use a new messageId.',
    name: "a reopened message with another role",
    setup: [start, finish],
  },
  {
    code: "invalid-transition",
    event: finish,
    message:
      'Cannot apply "message.finish": message "m" has status "complete"; event.status "complete" can only finish a "streaming" message. Send "message.finish" once per message, while it streams.',
    name: "a finish for a message that is not streaming",
    setup: [start, finish],
  },
  {
    code: "invalid-transition",
    event: { ...finish, status: "aborted" },
    message:
      'Cannot apply "message.finish": message "m" has status "complete" and no pending tool call, so there is nothing to abort. Abort a streaming message or one with a pending tool call.',
    name: "an abort with nothing to abort",
    setup: [start, finish],
  },
  {
    code: "invalid-transition",
    event: textStart,
    message: closed("text.start"),
    name: "a text part on a message that is not streaming",
    setup: [start, finish],
  },
  {
    code: "invalid-transition",
    event: textStart,
    message: duplicatePart("text.start"),
    name: "a text part with a used partId",
    setup: [start, textStart],
  },
  {
    code: "invalid-transition",
    event: { messageId, partId: "s", title: "Doc", type: "source.add" },
    message: closed("source.add"),
    name: "a source on a message that is not streaming",
    setup: [start, finish],
  },
  {
    code: "invalid-transition",
    event: { messageId, partId: "p", title: "Doc", type: "source.add" },
    message: duplicatePart("source.add"),
    name: "a source with a used partId",
    setup: [start, textStart],
  },
  {
    code: "invalid-transition",
    event: textDelta,
    message:
      'Cannot apply "text.delta": event.partId "p" matches no part in message "m". Send "text.start" for it first.',
    name: "a delta for an unknown part",
    setup: [start],
  },
  {
    code: "invalid-transition",
    event: { ...textDelta, type: "reasoning.delta" },
    message:
      'Cannot apply "reasoning.delta": part "p" in message "m" is a "text" part, not a "reasoning" part. Use the event type that matches its kind, or pick another partId.',
    name: "a delta of the wrong part kind",
    setup: [start, textStart],
  },
  {
    code: "invalid-transition",
    event: textDelta,
    message:
      'Cannot apply "text.delta": part "p" in message "m" has already finished. Open another part with "text.start" and a new partId.',
    name: "a delta for a finished part",
    setup: [start, textStart, textFinish],
  },
  {
    code: "invalid-transition",
    event: toolStart,
    message: closed("tool.start"),
    name: "a tool call on a message that is not streaming",
    setup: [start, finish],
  },
  {
    code: "invalid-transition",
    event: toolStart,
    message:
      'Cannot apply "tool.start": event.callId "c" is already used by a tool call. Use a new callId for each call.',
    name: "a tool call with a used callId",
    setup: [start, toolStart],
  },
  {
    code: "invalid-transition",
    event: argumentsDelta,
    message:
      'Cannot apply "tool.args.delta": event.callId "c" matches no tool call. Send "tool.start" for it first.',
    name: "arguments for an unknown tool call",
    setup: [start],
  },
  {
    code: "invalid-transition",
    event: argumentsDelta,
    message:
      'Cannot apply "tool.args.delta": tool call "c" already has its input. Send argument deltas before "tool.args.ready".',
    name: "an argument delta after the input is ready",
    setup: [start, toolStart, argumentsReady],
  },
  {
    code: "invalid-transition",
    event: argumentsReady,
    message:
      'Cannot apply "tool.args.ready": tool call "c" already has its input. Send "tool.args.ready" once per call.',
    name: "a second tool.args.ready",
    setup: [start, toolStart, argumentsReady],
  },
  {
    code: "invalid-transition",
    event: toolResult,
    message: noInput("tool.result"),
    name: "a result before the input",
    setup: [start, toolStart],
  },
  {
    code: "invalid-transition",
    event: { callId: "c", type: "tool.denied" },
    message: noInput("tool.denied"),
    name: "a denial before the input",
    setup: [start, toolStart],
  },
  {
    code: "invalid-transition",
    event: toolResult,
    message:
      'Cannot apply "tool.result": tool call "c" has status "complete" and accepts no more events. Start another call with "tool.start" and a new callId.',
    name: "a result for a settled tool call",
    setup: [start, toolStart, argumentsReady, toolResult],
  },
  {
    code: "invalid-transition",
    event: { callId: "c", error: problem, stage: "input", type: "tool.error" },
    message:
      'Cannot apply "tool.error": event.stage is "input" but tool call "c" already has its input. Use stage "output".',
    name: "an input failure after the input is ready",
    setup: [start, toolStart, argumentsReady],
  },
  {
    code: "invalid-transition",
    event: { callId: "c", error: problem, stage: "output", type: "tool.error" },
    message:
      'Cannot apply "tool.error": event.stage is "output" but tool call "c" has no input yet. Use stage "input", or send "tool.args.ready" first.',
    name: "an output failure before the input is ready",
    setup: [start, toolStart],
  },
  {
    code: "invalid-transition",
    event: interrupt,
    message:
      'Cannot apply "interrupt": event.interruptId "i" already exists. Use a new interruptId for each interrupt.',
    name: "an interrupt with a used id",
    setup: [start, interrupt],
  },
  {
    code: "invalid-transition",
    event: { ...interrupt, callId: "nope" },
    message:
      'Cannot apply "interrupt": event.callId "nope" matches no tool call. Send "tool.start" for it first, or omit callId.',
    name: "an interrupt for an unknown tool call",
    setup: [start],
  },
  {
    code: "invalid-transition",
    event: resume,
    message:
      'Cannot apply "resume": event.interruptId "i" matches no interrupt. Send "interrupt" for it first.',
    name: "a resume for an unknown interrupt",
    setup: [start],
  },
  {
    code: "invalid-transition",
    event: resume,
    message:
      'Cannot apply "resume": interrupt "i" already has a decision ("approve"). Send "resume" once per interrupt.',
    name: "a second resume",
    setup: [start, interrupt, resume],
  },
  {
    code: "invalid-transition",
    event: { ...resume, decision: { action: "retry" } },
    message:
      'Cannot apply "resume": event.decision.action "retry" is not allowed for interrupt "i"; use one of approve, deny.',
    name: "a decision the interrupt does not offer",
    setup: [start, interrupt],
  },
  {
    code: "invalid-transition",
    event: resume,
    message:
      'Cannot apply "resume": event.decision.action "approve" is not allowed for interrupt "i"; this interrupt offers no actions.',
    name: "a decision for an interrupt that offers no actions",
    setup: [start, { ...interrupt, actions: [] }],
  },
  {
    code: "invalid-patch",
    event: {
      ops: [
        { op: "add", path: "/a", value: 1 },
        { op: "remove", path: "/missing" },
      ],
      type: "state.patch",
    },
    message:
      'event.ops[1] ("remove" at "/missing"): Missing object member "missing". Fix that operation or send "state.snapshot".',
    name: "a patch operation that removes a missing member",
    setup: [{ type: "state.snapshot", value: {} }],
  },
  {
    code: "invalid-patch",
    event: {
      ops: [{ op: "test", path: "object", value: 0 }],
      type: "state.patch",
    },
    message:
      'event.ops[0] ("test" at "object"): Invalid JSON Pointer "object". Fix that operation or send "state.snapshot".',
    name: "a patch operation with a bad pointer",
    setup: [{ type: "state.snapshot", value: {} }],
  },
  {
    code: "invalid-patch",
    event: { ops: [{ op: "remove", path: "" }], type: "state.patch" },
    message:
      'event.ops: Patch must leave a JSON document at the root. Fix the operations or send "state.snapshot".',
    name: "a patch that removes the whole document",
    setup: [{ type: "state.snapshot", value: {} }],
  },
  {
    code: "invalid-transition",
    event: { error: problem, messageId: "nope", type: "error" },
    message:
      'Cannot apply "error": event.messageId "nope" matches no message in the snapshot. Omit messageId to fail every active message, or use the id of one.',
    name: "an error for an unknown message",
    setup: [start],
  },
  {
    code: "invalid-transition",
    event: { error: problem, messageId, type: "error" },
    message:
      'Cannot apply "error": message "m" has status "complete" and no pending tool call, so there is no work to fail. Omit messageId, or name a streaming message or a "complete" message with a pending tool call.',
    name: "an error for a message with no active work",
    setup: [start, finish],
  },
];

describe("agent V1 fold errors", () => {
  it.each(rows)(
    "rejects $name with a message that names the field, the value and the next step",
    ({ code, event, message, setup = [] }) => {
      const snapshot = snapshotAfter(setup);
      const result = reduceAgentUiEvent(
        snapshot,
        "seq" in event ? event : wire(event, setup.length + 1),
      );
      expect(result).toStrictEqual({
        error: { code, message },
        ok: false,
        snapshot,
      });
      expect(result.snapshot).toBe(snapshot);
    },
  );
});
