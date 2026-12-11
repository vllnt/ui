/* eslint-disable unicorn/no-null -- V1 fixtures exercise null as a JSON value. */
import { describe, expect, it } from "vitest";

import {
  type AgentUiEventV1,
  type AgentUiInterrupt,
  type AgentUiMessage,
  type AgentUiPart,
  type AgentUiSnapshot,
  createAgentUiSnapshot,
  type Json,
  type PatchOp,
  reduceAgentUiEvent,
} from "./agent";

type Body<TEvent> = TEvent extends AgentUiEventV1
  ? Omit<TEvent, "seq" | "streamId" | "version">
  : never;
type EventBody = Body<AgentUiEventV1>;
type Frame = Pick<
  AgentUiSnapshot,
  "error" | "interrupts" | "messages" | "state"
>;

const streamId = "conversation";
const messageId = "assistant";
const emptyFrame: Frame = { interrupts: [], messages: [], state: null };
const start = { messageId, role: "assistant", type: "message.start" } as const;
const finish = {
  messageId,
  status: "complete",
  type: "message.finish",
} as const;

function wire(body: EventBody, seq: number): AgentUiEventV1 {
  return { seq, streamId, version: 1, ...body };
}

function message(
  parts: readonly AgentUiPart[],
  status: AgentUiMessage["status"] = "streaming",
): AgentUiMessage {
  return { id: messageId, parts, role: "assistant", status };
}

function replay() {
  let current = createAgentUiSnapshot(streamId);
  expect(current).toStrictEqual({ lastSeq: 0, streamId, ...emptyFrame });

  return {
    reject(
      event: EventBody,
      code = "invalid-transition",
      seq = current.lastSeq + 1,
    ) {
      const result = reduceAgentUiEvent(current, wire(event, seq));
      expect(result).toMatchObject({ error: { code }, ok: false });
      expect(result.snapshot).toBe(current);
      return result;
    },
    get snapshot() {
      return current;
    },
    step(event: EventBody, expected: Partial<Frame> = {}) {
      const lastSeq = current.lastSeq + 1;
      const result = reduceAgentUiEvent(current, wire(event, lastSeq));
      expect(result).toStrictEqual({
        ok: true,
        snapshot: { lastSeq, streamId, ...emptyFrame, ...expected },
      });
      expect(result.snapshot).not.toBe(current);
      current = result.snapshot;
    },
  };
}

describe("agent V1 replay", () => {
  it("ignores a duplicate cursor and rejects gaps without losing the last frame", () => {
    const frames = replay();
    frames.step(start, { messages: [message([])] });
    const initial = frames.snapshot;
    const textStart = {
      messageId,
      partId: "text",
      type: "text.start",
    } as const;
    const emptyText = {
      kind: "text",
      partId: "text",
      streaming: true,
      text: "",
    } as const;
    const delta = {
      delta: "hello",
      messageId,
      partId: "text",
      type: "text.delta",
    } as const;
    const gap = frames.reject(delta, "sequence-gap", 3);
    expect(gap).toStrictEqual({
      error: {
        code: "sequence-gap",
        message: "Expected sequence 2, received 3.",
      },
      ok: false,
      snapshot: initial,
    });
    frames.step(textStart, { messages: [message([emptyText])] });
    frames.step(delta, {
      messages: [message([{ ...emptyText, text: "hello" }])],
    });
    const latest = frames.snapshot;
    [wire(start, 1), wire(delta, 3)].forEach((event) => {
      const duplicate = reduceAgentUiEvent(latest, event);
      expect(duplicate).toStrictEqual({ ok: true, snapshot: latest });
      expect(duplicate.snapshot).toBe(latest);
    });
  });

  it("rejects wrong versions, unknown kinds, stream mismatches and unusable sequences", () => {
    const snapshot = createAgentUiSnapshot(streamId);
    const event = wire(start, 1);
    const invalid = [
      [{ ...event, version: 2 }, "unsupported-version"],
      [{ ...event, type: "future.start" }, "unsupported-event"],
      [{ ...event, streamId: "other" }, "stream-mismatch"],
      ...[0, -1, 1.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER + 1].map(
        (seq) => [{ ...event, seq }, "invalid-sequence"] as const,
      ),
    ] as const;
    invalid.forEach(([invalidEvent, code]) => {
      const result = reduceAgentUiEvent(
        snapshot,
        invalidEvent as AgentUiEventV1,
      );
      expect(result).toMatchObject({ error: { code }, ok: false });
      expect(result.snapshot).toBe(snapshot);
    });
  });

  it("enforces IDs and lifecycles before and after continuation", () => {
    const frames = replay();
    const part = { messageId, partId: "p" };
    const text = {
      kind: "text",
      partId: "p",
      streaming: true,
      text: "",
    } as const;
    frames.reject({ type: "text.start", ...part });
    frames.step(start, { messages: [message([])] });
    frames.reject(start);
    frames.reject({ type: "text.delta", ...part, delta: "before start" });
    frames.step(
      { type: "text.start", ...part },
      { messages: [message([text])] },
    );
    frames.reject({ type: "reasoning.delta", ...part, delta: "wrong kind" });
    frames.reject({ type: "source.add", ...part, title: "duplicate ID" });
    const settled = { ...text, streaming: false };
    frames.step(
      { type: "text.finish", ...part },
      { messages: [message([settled])] },
    );
    frames.reject({ type: "text.delta", ...part, delta: "already finished" });
    frames.step(finish, { messages: [message([settled], "complete")] });
    frames.reject(finish);
    frames.reject({ ...finish, status: "aborted" });
    frames.reject({ messageId, role: "user", type: "message.start" });
    frames.reject({ messageId, partId: "new", type: "text.start" });
    const previousParts = frames.snapshot.messages[0]?.parts;
    frames.step(start, { messages: [message([settled])] });
    expect(frames.snapshot.messages[0]?.parts).toBe(previousParts);
    frames.reject({ type: "text.start", ...part });
    const citation = {
      filename: "notes.txt",
      kind: "source",
      mediaType: "text/plain",
      partId: "source",
      title: "Notes",
    } as const;
    frames.step(
      {
        filename: citation.filename,
        mediaType: citation.mediaType,
        messageId,
        partId: citation.partId,
        title: citation.title,
        type: "source.add",
      },
      { messages: [message([settled, citation])] },
    );
    const untitled = {
      kind: "source",
      partId: "url-source",
      url: "https://example.com/",
    } as const;
    frames.step(
      {
        messageId,
        partId: untitled.partId,
        type: "source.add",
        url: untitled.url,
      },
      { messages: [message([settled, citation, untitled])] },
    );
    const continued = { ...text, partId: "new" };
    frames.step(
      { messageId, partId: "new", type: "text.start" },
      { messages: [message([settled, citation, untitled, continued])] },
    );
  });

  it("replays interleaved calls, text and reasoning with a late tool result", () => {
    const frames = replay();
    const text = {
      kind: "text",
      partId: "text",
      streaming: true,
      text: "",
    } as const;
    const reasoning = {
      kind: "reasoning",
      partId: "reason",
      streaming: true,
      text: "",
    } as const;
    const a = {
      argsText: "",
      callId: "a",
      encoding: "json",
      kind: "tool",
      name: "lookup",
      result: { status: "pending" },
    } as const;
    const b = {
      argsText: "",
      callId: "b",
      kind: "tool",
      name: "search",
      result: { status: "pending" },
    } as const;
    const textRef = { messageId, partId: text.partId };
    const reasonRef = { messageId, partId: reasoning.partId };

    frames.step(start, { messages: [message([])] });
    frames.step(
      { type: "text.start", ...textRef },
      { messages: [message([text])] },
    );
    frames.step(
      {
        callId: "a",
        encoding: "json",
        messageId,
        name: "lookup",
        type: "tool.start",
      },
      { messages: [message([text, a])] },
    );
    frames.step(
      { type: "reasoning.start", ...reasonRef },
      { messages: [message([text, a, reasoning])] },
    );
    frames.step(
      { callId: "b", messageId, name: "search", type: "tool.start" },
      { messages: [message([text, a, reasoning, b])] },
    );

    const prior = frames.snapshot;
    const aDraft = { ...a, argsText: '{"key":' };
    frames.step(
      { callId: "a", delta: aDraft.argsText, type: "tool.args.delta" },
      { messages: [message([text, aDraft, reasoning, b])] },
    );
    expect(frames.snapshot.messages[0]?.parts[0]).toBe(
      prior.messages[0]?.parts[0],
    );
    expect(frames.snapshot.messages[0]?.parts[3]).toBe(
      prior.messages[0]?.parts[3],
    );
    const bReady = { ...b, input: null };
    frames.step(
      { callId: "b", input: null, type: "tool.args.ready" },
      { messages: [message([text, aDraft, reasoning, bReady])] },
    );
    const aBytes = { ...aDraft, argsText: '{"key":1}' };
    frames.step(
      { callId: "a", delta: "1}", type: "tool.args.delta" },
      { messages: [message([text, aBytes, reasoning, bReady])] },
    );
    const aReady = { ...aBytes, input: { key: 1 } };
    frames.step(
      { callId: "a", input: aReady.input, type: "tool.args.ready" },
      { messages: [message([text, aReady, reasoning, bReady])] },
    );

    const preliminary = {
      ...aReady,
      result: { output: ["first"], status: "preliminary" },
    } as const;
    frames.step(
      {
        callId: "a",
        output: ["first"],
        preliminary: true,
        type: "tool.result",
      },
      { messages: [message([text, preliminary, reasoning, bReady])] },
    );
    const explained = { ...reasoning, text: "Checking both sources." };
    frames.step(
      { type: "reasoning.delta", ...reasonRef, delta: explained.text },
      { messages: [message([text, preliminary, explained, bReady])] },
    );
    const reasonDone = { ...explained, streaming: false };
    frames.step(
      { type: "reasoning.finish", ...reasonRef },
      { messages: [message([text, preliminary, reasonDone, bReady])] },
    );
    const textDelta = { ...text, text: "Found it." };
    frames.step(
      { type: "text.delta", ...textRef, delta: textDelta.text },
      { messages: [message([textDelta, preliminary, reasonDone, bReady])] },
    );
    const textDone = { ...textDelta, streaming: false };
    frames.step(
      { type: "text.finish", ...textRef },
      { messages: [message([textDone, preliminary, reasonDone, bReady])] },
    );
    const bDenied = { ...bReady, result: { status: "denied" } } as const;
    frames.step(
      { callId: "b", type: "tool.denied" },
      { messages: [message([textDone, preliminary, reasonDone, bDenied])] },
    );
    frames.step(finish, {
      messages: [
        message([textDone, preliminary, reasonDone, bDenied], "complete"),
      ],
    });
    const completed = {
      ...aReady,
      result: { output: ["first", "second"], status: "complete" },
    } as const;
    frames.step(
      { callId: "a", output: completed.result.output, type: "tool.result" },
      {
        messages: [
          message([textDone, completed, reasonDone, bDenied], "complete"),
        ],
      },
    );
    frames.reject({ callId: "b", output: null, type: "tool.result" });
    frames.reject({ callId: "a", output: null, type: "tool.result" });
    frames.reject({ callId: "missing", output: null, type: "tool.result" });
  });

  it("keeps a tool error local, then aborts active parts without erasing content", () => {
    const frames = replay();
    const text = {
      kind: "text",
      partId: "p",
      streaming: true,
      text: "",
    } as const;
    const received = { ...text, text: "partial" };
    const draft = {
      argsText: "",
      callId: "draft",
      kind: "tool",
      name: "draft",
      result: { status: "pending" },
    } as const;
    const pending = { ...draft, callId: "ready" };
    const ready = { ...pending, input: "ready" };
    const inputProblem = { code: "parse-error", message: "Invalid arguments." };
    const failedInput = { unexpected: true };
    const localFailure = {
      ...draft,
      result: {
        error: inputProblem,
        failedInput,
        stage: "input",
        status: "error",
      },
    } as const;

    frames.step(start, { messages: [message([])] });
    frames.step(
      { messageId, partId: "p", type: "text.start" },
      { messages: [message([text])] },
    );
    frames.step(
      { delta: "partial", messageId, partId: "p", type: "text.delta" },
      { messages: [message([received])] },
    );
    frames.step(
      { callId: "draft", messageId, name: "draft", type: "tool.start" },
      { messages: [message([received, draft])] },
    );
    frames.reject({
      callId: "draft",
      error: inputProblem,
      stage: "output",
      type: "tool.error",
    });
    frames.reject({ callId: "draft", output: null, type: "tool.result" });
    frames.step(
      {
        callId: "draft",
        error: inputProblem,
        failedInput,
        stage: "input",
        type: "tool.error",
      },
      { messages: [message([received, localFailure])] },
    );
    frames.step(
      { callId: "ready", messageId, name: "draft", type: "tool.start" },
      { messages: [message([received, localFailure, pending])] },
    );
    frames.step(
      { callId: "ready", input: ready.input, type: "tool.args.ready" },
      { messages: [message([received, localFailure, ready])] },
    );
    frames.reject({
      callId: "ready",
      delta: "too late",
      type: "tool.args.delta",
    });
    const abort = { code: "message-aborted", message: "Message was aborted." };
    const cancelled = {
      ...ready,
      result: { error: abort, stage: "output", status: "error" },
    } as const;
    frames.step(
      { ...finish, status: "aborted" },
      {
        messages: [
          message(
            [{ ...received, streaming: false }, localFailure, cancelled],
            "aborted",
          ),
        ],
      },
    );
    frames.reject({ callId: "ready", output: null, type: "tool.result" });
    frames.reject(start);
  });

  it("settles a pending tool when an abort follows message completion", () => {
    const frames = replay();
    const pending = {
      argsText: "",
      callId: "pending",
      kind: "tool",
      name: "search",
      result: { status: "pending" },
    } as const;
    const ready = { ...pending, input: "query" };
    const second = { ...pending, callId: "finished" };
    const secondReady = { ...second, input: "another query" };
    const finished = {
      ...secondReady,
      result: { output: "answer", status: "complete" },
    } as const;
    const approval = {
      actions: ["approve"],
      callId: ready.callId,
      id: "approval",
      prompt: "Continue?",
    } as const;

    frames.step(start, { messages: [message([])] });
    frames.step(
      {
        callId: pending.callId,
        messageId,
        name: pending.name,
        type: "tool.start",
      },
      { messages: [message([pending])] },
    );
    frames.step(
      { callId: ready.callId, input: ready.input, type: "tool.args.ready" },
      { messages: [message([ready])] },
    );
    frames.step(
      {
        callId: second.callId,
        messageId,
        name: second.name,
        type: "tool.start",
      },
      { messages: [message([ready, second])] },
    );
    frames.step(
      {
        callId: secondReady.callId,
        input: secondReady.input,
        type: "tool.args.ready",
      },
      { messages: [message([ready, secondReady])] },
    );
    frames.step(
      {
        callId: finished.callId,
        output: finished.result.output,
        type: "tool.result",
      },
      { messages: [message([ready, finished])] },
    );
    frames.step(
      {
        actions: approval.actions,
        callId: approval.callId,
        interruptId: approval.id,
        prompt: approval.prompt,
        type: "interrupt",
      },
      { interrupts: [approval], messages: [message([ready, finished])] },
    );
    frames.step(finish, {
      interrupts: [approval],
      messages: [message([ready, finished], "complete")],
    });

    const beforeAbort = frames.snapshot;
    const cancelled = {
      ...ready,
      result: {
        error: { code: "message-aborted", message: "Message was aborted." },
        stage: "output",
        status: "error",
      },
    } as const;
    frames.step(
      { ...finish, status: "aborted" },
      {
        interrupts: [approval],
        messages: [message([cancelled, finished], "aborted")],
      },
    );
    expect(frames.snapshot.messages[0]?.parts[1]).toBe(
      beforeAbort.messages[0]?.parts[1],
    );
    expect(frames.snapshot.interrupts).toBe(beforeAbort.interrupts);
    const decision = {
      action: "approve",
      reason: "Reviewed the remaining action.",
    } as const;
    frames.step(
      { decision, interruptId: approval.id, type: "resume" },
      {
        interrupts: [{ ...approval, decision }],
        messages: [message([cancelled, finished], "aborted")],
      },
    );
  });

  it("settles message-scoped and stream errors while preserving pending interrupts", () => {
    const frames = replay();
    const other = {
      id: "other",
      parts: [],
      role: "assistant",
      status: "streaming",
    } as const;
    const approval: AgentUiInterrupt = {
      actions: ["approve"],
      id: "approval",
      prompt: "Continue?",
    };
    const task = {
      argsText: "",
      callId: "task",
      kind: "tool",
      name: "next",
      result: { status: "pending" },
    } as const;
    const unavailable = { code: "unavailable", message: "Unavailable." };
    const disconnected = { message: "Disconnected." };
    const failed = {
      ...task,
      result: { error: unavailable, stage: "input", status: "error" },
    } as const;

    frames.step(start, { messages: [message([])] });
    frames.step(
      { ...start, messageId: other.id },
      { messages: [message([]), other] },
    );
    frames.step(
      { callId: "task", messageId, name: "next", type: "tool.start" },
      { messages: [message([task]), other] },
    );
    frames.reject({
      callId: "task",
      messageId: other.id,
      name: "next",
      type: "tool.start",
    });
    frames.step(finish, { messages: [message([task], "complete"), other] });
    frames.step(
      {
        actions: approval.actions,
        interruptId: approval.id,
        prompt: approval.prompt,
        type: "interrupt",
      },
      {
        interrupts: [approval],
        messages: [message([task], "complete"), other],
      },
    );
    const previousOther = frames.snapshot.messages[1];
    frames.step(
      { error: unavailable, messageId, type: "error" },
      {
        error: unavailable,
        interrupts: [approval],
        messages: [message([failed], "error"), other],
      },
    );
    expect(frames.snapshot.messages[1]).toBe(previousOther);
    const previousFailure = frames.snapshot.messages[0];
    frames.step(
      { error: disconnected, type: "error" },
      {
        error: disconnected,
        interrupts: [approval],
        messages: [message([failed], "error"), { ...other, status: "error" }],
      },
    );
    expect(frames.snapshot.messages[0]).toBe(previousFailure);
    frames.reject({ error: disconnected, messageId: "unknown", type: "error" });
  });

  it("resumes multiple interrupts independently and accepts only acknowledged offered actions", () => {
    const frames = replay();
    const tool = {
      argsText: "",
      callId: "tool",
      kind: "tool",
      name: "review",
      result: { status: "pending" },
    } as const;
    const ready = { ...tool, input: { width: 20 } };
    const first = {
      actions: ["edit", "deny"],
      callId: tool.callId,
      id: "first",
      prompt: "Review width",
    } as const;
    const second = {
      actions: ["retry", "cancel"],
      id: "second",
      prompt: "Retry?",
    } as const;
    const interrupt = ({ id, ...fields }: AgentUiInterrupt) =>
      ({ interruptId: id, type: "interrupt", ...fields }) as const;

    frames.step(start, { messages: [message([])] });
    frames.step(
      { callId: tool.callId, messageId, name: tool.name, type: "tool.start" },
      { messages: [message([tool])] },
    );
    frames.step(
      { callId: tool.callId, input: ready.input, type: "tool.args.ready" },
      { messages: [message([ready])] },
    );
    const complete = [message([ready], "complete")];
    frames.step(finish, { messages: complete });
    frames.reject({ ...interrupt(first), callId: "missing" });
    frames.step(interrupt(first), { interrupts: [first], messages: complete });
    frames.reject(interrupt(first));
    frames.step(interrupt(second), {
      interrupts: [first, second],
      messages: complete,
    });
    const pending = frames.snapshot.interrupts[0];
    frames.reject({
      decision: { action: "approve" },
      interruptId: first.id,
      type: "resume",
    });
    const retried = { ...second, decision: { action: "retry" } } as const;
    frames.step(
      { decision: retried.decision, interruptId: second.id, type: "resume" },
      { interrupts: [first, retried], messages: complete },
    );
    expect(frames.snapshot.interrupts[0]).toBe(pending);
    frames.reject({
      decision: { action: "cancel" },
      interruptId: second.id,
      type: "resume",
    });
    const edited = {
      ...first,
      decision: { action: "edit", input: { width: 80 } },
    } as const;
    frames.step(
      { decision: edited.decision, interruptId: first.id, type: "resume" },
      { interrupts: [edited, retried], messages: complete },
    );
  });
});

describe("agent V1 shared JSON state", () => {
  it("applies all six operations with escaped keys and array insertion in wire order", () => {
    const frames = replay();
    const unaffected = Object.freeze({ stable: true });
    const state = Object.freeze({
      "": "empty key",
      "a/b": Object.freeze({ "~key": Object.freeze([1, 2]) }),
      unaffected,
      "~1": null,
    });
    frames.step({ type: "state.snapshot", value: state }, { state });
    const ops: PatchOp[] = [
      { op: "test", path: "/~01", value: null },
      { op: "add", path: "/a~1b/~0key/1", value: 3 },
      { op: "add", path: "/a~1b/~0key/-", value: 4 },
      { from: "/a~1b/~0key/0", op: "move", path: "/a~1b/~0key/2" },
      { from: "/a~1b/~0key", op: "copy", path: "/copy" },
      { op: "replace", path: "/copy/0", value: 9 },
      { op: "remove", path: "/" },
      {
        op: "test",
        path: "",
        value: {
          "a/b": { "~key": [3, 2, 1, 4] },
          copy: [9, 2, 1, 4],
          unaffected,
          "~1": null,
        },
      },
    ];
    frames.step(
      { ops, type: "state.patch" },
      {
        state: {
          "a/b": { "~key": [3, 2, 1, 4] },
          copy: [9, 2, 1, 4],
          unaffected,
          "~1": null,
        },
      },
    );
    expect(frames.snapshot.state).toHaveProperty("unaffected", unaffected);
    const patched = frames.snapshot.state as { unaffected: Json };
    expect(patched.unaffected).toBe(unaffected);
    expect(state["a/b"]["~key"]).toEqual([1, 2]);
    frames.step(
      {
        ops: [{ op: "replace", path: "", value: [false] }],
        type: "state.patch",
      },
      { state: [false] },
    );
    frames.step(
      {
        ops: [
          { op: "remove", path: "" },
          { op: "add", path: "", value: { root: true } },
        ],
        type: "state.patch",
      },
      { state: { root: true } },
    );
  });

  it("rejects invalid pointers and failed tests atomically, with the cursor reusable", () => {
    const frames = replay();
    const state = Object.freeze({
      items: Object.freeze([1]),
      object: Object.freeze({ key: "value" }),
    });
    frames.step({ type: "state.snapshot", value: state }, { state });
    const failing: PatchOp[] = [
      { op: "test", path: "/items", value: [] },
      { op: "remove", path: "/missing" },
      { op: "replace", path: "/items/01", value: 2 },
      { op: "add", path: "/items/3", value: 2 },
      { op: "test", path: "/items/-", value: 2 },
      { op: "add", path: "/missing/child", value: 1 },
      { op: "add", path: "/object/key/child", value: 1 },
      { from: "/object", op: "move", path: "/object/descendant" },
      { from: "/missing", op: "copy", path: "/copy" },
      { op: "test", path: "/object/~2", value: 0 },
      { op: "test", path: "object", value: 0 },
      { op: "replace", path: "/toString", value: 0 },
      { op: "add", path: "/__proto__/polluted", value: true },
    ];
    failing.forEach((operation) => {
      const result = frames.reject(
        {
          ops: [{ op: "add", path: "/items/-", value: 2 }, operation],
          type: "state.patch",
        },
        "invalid-patch",
      );
      expect(result).toMatchObject({
        error: { message: expect.stringMatching(/^Patch operation 2:/) },
      });
      expect(result.snapshot.state).toBe(state);
      expect(state.items).toEqual([1]);
    });
    frames.reject(
      { ops: [{ op: "remove", path: "" }], type: "state.patch" },
      "invalid-patch",
    );
    frames.step(
      {
        ops: [{ op: "add", path: "/__proto__", value: { own: true } }],
        type: "state.patch",
      },
      {
        state: { ...state, ["__proto__"]: { own: true } },
      },
    );
    expect(Object.getPrototypeOf(frames.snapshot.state)).toBe(Object.prototype);
  });
});
