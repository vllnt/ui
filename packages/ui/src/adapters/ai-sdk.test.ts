import { Chat } from "@ai-sdk/react";
import {
  createAgentUiSnapshot,
  reduceAgentUiEvent,
} from "@vllnt/ui-core/agent";
import { readUIMessageStream, type UIMessage, type UIMessageChunk } from "ai";
import { describe, expect, it, vi } from "vitest";

import {
  createAISdkChunkNormalizer,
  projectAISdkMessages,
  respondToAISdkApproval,
} from "./ai-sdk";

function stream(chunks: readonly UIMessageChunk[]) {
  return new ReadableStream<UIMessageChunk>({
    start(controller) {
      chunks.forEach((chunk) => {
        controller.enqueue(chunk);
      });
      controller.close();
    },
  });
}

async function sdkMessage(
  chunks: readonly UIMessageChunk[],
  previous?: UIMessage,
) {
  const frames = readUIMessageStream({
    ...(previous === undefined ? {} : { message: previous }),
    stream: stream(chunks),
    terminateOnError: true,
  });
  let last: UIMessage | undefined;
  await frames.pipeTo(
    new WritableStream<UIMessage>({
      write(frame) {
        last = frame;
      },
    }),
  );
  if (!last) throw new Error("The SDK produced no message.");
  return last;
}

const firstTurn: UIMessageChunk[] = [
  { messageId: "m", type: "start" },
  { id: "text", type: "text-start" },
  { delta: "Hel", id: "text", type: "text-delta" },
  { id: "reason", type: "reasoning-start" },
  { delta: "Context", id: "reason", type: "reasoning-delta" },
  { delta: "lo", id: "text", type: "text-delta" },
  { id: "text", type: "text-end" },
  { id: "reason", type: "reasoning-end" },
  { sourceId: "src", type: "source-url", url: "https://example.com/notes" },
  {
    inputEncoding: "text",
    toolCallId: "static",
    toolName: "lookup",
    type: "tool-input-start",
  },
  { inputTextDelta: "ask ", toolCallId: "static", type: "tool-input-delta" },
  { inputTextDelta: "me", toolCallId: "static", type: "tool-input-delta" },
  {
    input: "ask me",
    toolCallId: "static",
    toolName: "lookup",
    type: "tool-input-available",
  },
  {
    dynamic: true,
    input: {},
    toolCallId: "dynamic",
    toolName: "search",
    type: "tool-input-available",
  },
  {
    output: ["one"],
    preliminary: true,
    toolCallId: "dynamic",
    type: "tool-output-available",
  },
  {
    approvalDescriptor: { opaque: true },
    approvalId: "approval",
    toolCallId: "static",
    type: "tool-approval-request",
  },
  { type: "finish" },
];

function assertRecordedReplay(chunks: readonly UIMessageChunk[]) {
  const normalizer = createAISdkChunkNormalizer("chat");
  return chunks.reduce((replay, chunk) => {
    const result = normalizer.push(chunk);
    expect(result.problem).toBeUndefined();
    const current = result.events.reduce((previous, event) => {
      expect(event.seq).toBe(previous.lastSeq + 1);
      const frame = reduceAgentUiEvent(previous, event);
      expect(frame.ok).toBe(true);
      return frame.snapshot;
    }, replay);
    expect(result.snapshot).toEqual(current);
    return current;
  }, createAgentUiSnapshot("chat"));
}

function toolInput(toolCallId: string, input: string): UIMessageChunk {
  return {
    input,
    toolCallId,
    toolName: "lookup",
    type: "tool-input-available",
  };
}

function requestApproval(toolCallId: string): UIMessageChunk {
  return {
    approvalDescriptor: { opaque: true },
    approvalId: "next-approval",
    toolCallId,
    type: "tool-approval-request",
  };
}

function citeUrl(id: string, sourceId: string, url: string): UIMessageChunk {
  return {
    citations: [
      { source: { id: sourceId, sourceType: "url", type: "source", url } },
    ],
    id,
    type: "text-end",
  };
}

function historyPartIds(snapshot: ReturnType<typeof createAgentUiSnapshot>) {
  return snapshot.messages.map(({ parts }) =>
    parts.map((part) => (part.kind === "tool" ? part.callId : part.partId)),
  );
}

function sourceParts(snapshot: ReturnType<typeof createAgentUiSnapshot>) {
  return snapshot.messages.flatMap(({ parts }) =>
    parts.filter(({ kind }) => kind === "source"),
  );
}

function expectPendingApproval(
  snapshot: ReturnType<typeof createAgentUiSnapshot>,
  callId: string,
) {
  expect(snapshot.interrupts).toEqual([
    {
      actions: ["approve", "deny"],
      callId,
      id: "next-approval",
      prompt: "Approve lookup?",
    },
  ]);
}

const sourceA = {
  sourceId: "a",
  type: "source-url",
  url: "https://example.com/a",
} as const;
const sourceB = { ...sourceA, url: "https://example.com/b" };

function sourceConflict(messageId: string, sourceId: string) {
  return {
    code: "conflicting-ai-sdk-source",
    message: `Conflicting source "${sourceId}" in message "${messageId}".`,
  };
}

describe("AI SDK adapters", () => {
  it("projects real SDK parts, and preserves delta boundaries and encoding in replay", async () => {
    const message = await sdkMessage(firstTurn);
    const projection = projectAISdkMessages([message], { streamId: "chat" });
    const replay = assertRecordedReplay(firstTurn);

    expect(projection.problems).toEqual([]);
    expect(replay.messages[0]?.parts).toMatchObject([
      { kind: "text", partId: "text", streaming: false, text: "Hello" },
      {
        kind: "reasoning",
        partId: "reason",
        streaming: false,
        text: "Context",
      },
      {
        kind: "source",
        partId: "src",
        url: "https://example.com/notes",
      },
      { argsText: "ask me", encoding: "text", input: "ask me", name: "lookup" },
      {
        input: {},
        name: "search",
        result: { output: ["one"], status: "preliminary" },
      },
    ]);
    expect(projection.snapshot.messages[0]?.parts).toMatchObject([
      { partId: "m:0", text: "Hello" },
      { partId: "reason", text: "Context" },
      { partId: "src", url: "https://example.com/notes" },
      { argsText: "", input: "ask me", name: "lookup" },
      {
        input: {},
        name: "search",
        result: { output: ["one"], status: "preliminary" },
      },
    ]);
    expect(projection.snapshot.interrupts).toEqual(replay.interrupts);
    expect(replay.interrupts).toEqual([
      {
        actions: ["approve", "deny"],
        callId: "static",
        id: "approval",
        prompt: "Approve lookup?",
      },
    ]);
  });

  it("rehydrates a continuation, reopens a reused assistant ID and replaces preliminary output", async () => {
    const initial = await sdkMessage(firstTurn);
    const { snapshot } = projectAISdkMessages([initial], { streamId: "chat" });
    const continuation: UIMessageChunk[] = [
      { messageId: "m", type: "start" },
      { messageId: "m", type: "start" },
      {
        approvalId: "approval",
        approved: false,
        reason: "Skip",
        type: "tool-approval-response",
      },
      { toolCallId: "static", type: "tool-output-denied" },
      {
        output: ["one", "two"],
        toolCallId: "dynamic",
        type: "tool-output-available",
      },
      { id: "next-text", type: "text-start" },
      { delta: " again", id: "next-text", type: "text-delta" },
      { id: "next-text", type: "text-end" },
      { type: "finish" },
    ];
    const normalizer = createAISdkChunkNormalizer(snapshot);
    const frames = continuation.map(normalizer.push);
    const finalMessage = await sdkMessage(continuation, initial);
    const projected = projectAISdkMessages([finalMessage], {
      streamId: "chat",
    }).snapshot;
    const final = frames.at(-1)?.snapshot;
    expect(frames.flatMap(({ problem }) => problem ?? [])).toEqual([]);
    expect(frames[0]?.events[0]?.seq).toBe(snapshot.lastSeq + 1);
    expect(frames[1]?.events).toEqual([]);
    expect(final?.messages).toHaveLength(1);
    expect(final?.messages[0]?.parts.map((part) => part.kind)).toEqual(
      projected.messages[0]?.parts.map((part) => part.kind),
    );
    expect(final?.messages[0]?.parts.slice(3)).toMatchObject([
      { result: { status: "denied" } },
      { result: { output: ["one", "two"], status: "complete" } },
      { partId: "next-text", text: " again" },
    ]);
    expect(final?.messages[0]?.parts[0]).toBe(snapshot.messages[0]?.parts[0]);
    expect(final?.interrupts[0]?.decision).toEqual({
      action: "deny",
      reason: "Skip",
    });
    expect(projected.interrupts[0]?.decision).toBeUndefined();
    const continuous = assertRecordedReplay([...firstTurn, ...continuation]);
    expect(continuous.messages[0]?.parts[0]).toMatchObject({
      partId: "text",
      text: "Hello",
    });
    expect(continuous.messages[0]?.parts.at(-1)).toMatchObject({
      partId: "next-text",
      text: " again",
    });
  });

  it("keeps a local approval pending until host acknowledgement", async () => {
    const message = await sdkMessage([
      ...firstTurn,
      {
        approvalId: "approval",
        approved: true,
        type: "tool-approval-response",
      },
    ]);
    const addToolApprovalResponse = vi.fn(() => Promise.resolve());
    await respondToAISdkApproval({ addToolApprovalResponse }, "approval", {
      action: "approve",
      reason: "Looks good",
    });
    expect(addToolApprovalResponse).toHaveBeenCalledWith({
      approved: true,
      id: "approval",
      reason: "Looks good",
    });
    expect(
      projectAISdkMessages([message], { streamId: "chat" }).snapshot
        .interrupts[0]?.decision,
    ).toBeUndefined();
    const ack = { approved: true, id: "approval" };
    const confirmed: UIMessage = {
      ...message,
      parts: [
        ...message.parts,
        {
          data: ack,
          type: "data-agent-approval-ack",
        },
      ],
    };
    expect(
      projectAISdkMessages([confirmed], { streamId: "chat" }).snapshot
        .interrupts[0]?.decision,
    ).toBeUndefined();
    expect(
      projectAISdkMessages([confirmed], {
        isTrustedApprovalAck: (messageId, data) =>
          messageId === message.id && data === ack,
        streamId: "chat",
      }).snapshot.interrupts[0]?.decision,
    ).toEqual({ action: "approve" });
  });

  it("continues text and reasoning with their original IDs after restoring a snapshot", () => {
    const initial = assertRecordedReplay([
      { messageId: "m", type: "start" },
      { id: "source:notes", type: "text-start" },
      { delta: "Before", id: "source:notes", type: "text-delta" },
      { id: "source:context", type: "reasoning-start" },
      { delta: "Some", id: "source:context", type: "reasoning-delta" },
    ]);
    const normalizer = createAISdkChunkNormalizer(initial);
    const chunks: UIMessageChunk[] = [
      { delta: " and after", id: "source:notes", type: "text-delta" },
      { delta: " context", id: "source:context", type: "reasoning-delta" },
      { id: "source:notes", type: "text-end" },
      { id: "source:context", type: "reasoning-end" },
    ];
    const results = chunks.map(normalizer.push);
    expect(results.map(({ problem }) => problem?.code)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(initial.messages[0]?.parts).toMatchObject([
      { kind: "text", partId: "source:notes", streaming: true },
      { kind: "reasoning", partId: "source:context", streaming: true },
    ]);
    expect(results.at(-1)?.snapshot.messages[0]?.parts).toMatchObject([
      { partId: "source:notes", streaming: false, text: "Before and after" },
      { partId: "source:context", streaming: false, text: "Some context" },
    ]);
  });

  it("shares one ID table across all part kinds and restores it from a checkpoint", async () => {
    const normalizer = createAISdkChunkNormalizer("chat");
    // Match the first text part's projection key. The SDK drops text wire IDs.
    const id = "m:1";
    const source = {
      sourceId: id,
      type: "source-url",
      url: "https://example.com",
    } as const;
    const chunks: UIMessageChunk[] = [
      { messageId: "m", type: "start" },
      source,
      { id, type: "text-start" },
      { id, type: "reasoning-start" },
      { delta: "Answer", id, type: "text-delta" },
      { delta: "Context", id, type: "reasoning-delta" },
      { toolCallId: id, toolName: "search", type: "tool-input-start" },
    ];
    chunks.forEach((chunk) => {
      expect(normalizer.push(chunk).problem).toBeUndefined();
    });

    const checkpoint = structuredClone(normalizer.checkpoint());
    const resumed = createAISdkChunkNormalizer(checkpoint);
    const continuation: UIMessageChunk[] = [
      { delta: " continued", id, type: "text-delta" },
      { delta: " added", id, type: "reasoning-delta" },
      { id, type: "text-end" },
      { id, type: "reasoning-end" },
      {
        input: {},
        toolCallId: id,
        toolName: "search",
        type: "tool-input-available",
      },
      { type: "finish" },
      { messageId: "m", type: "start" },
      source,
      { output: ["result"], toolCallId: id, type: "tool-output-available" },
      { type: "finish" },
    ];
    continuation.forEach((chunk) => {
      const result = resumed.push(chunk);
      expect(result.problem).toBeUndefined();
      expect(result).toEqual(normalizer.push(chunk));
    });
    const expected = [
      { kind: "source", partId: id, url: source.url },
      { kind: "text", partId: "m:1:2", text: "Answer continued" },
      { kind: "reasoning", partId: "m:1:3", text: "Context added" },
      { callId: "m:1:4", kind: "tool", result: { output: ["result"] } },
    ];
    expect(resumed.checkpoint().snapshot.messages[0]?.parts).toMatchObject(
      expected,
    );
    const message = await sdkMessage([...chunks, ...continuation]);
    const projected = projectAISdkMessages([message], { streamId: "chat" });
    expect(projected.problems).toEqual([]);
    expect(projected.snapshot.messages[0]?.parts).toMatchObject(expected);
  });

  it.each(["x", "m:0"])(
    "keeps distinct source IDs after text %s",
    async (id) => {
      const chunks: UIMessageChunk[] = [
        { messageId: "m", type: "start" },
        { id, type: "text-start" },
        { delta: "References", id, type: "text-delta" },
        { id, type: "text-end" },
        {
          sourceId: id,
          type: "source-url",
          url: "https://example.com/collided",
        },
        {
          sourceId: `:${id}`,
          type: "source-url",
          url: "https://example.com/free",
        },
        { type: "finish" },
      ];
      const message = await sdkMessage(chunks);
      // Also cover callers that supply the original text ID alongside SDK parts.
      if (id === "x")
        message.parts = message.parts.map((part) =>
          part.type === "text" ? { ...part, id } : part,
        );
      const projected = projectAISdkMessages([message], { streamId: "chat" });
      expect(projected.problems).toEqual([]);
      const expected = [
        { kind: "text", partId: id },
        { kind: "source", partId: `${id}:2` },
        { kind: "source", partId: `:${id}` },
      ];
      expect(assertRecordedReplay(chunks).messages[0]?.parts).toMatchObject(
        expected,
      );
      expect(projected.snapshot.messages[0]?.parts).toMatchObject(expected);
    },
  );

  it.each(["complete", "incomplete"] as const)(
    "keeps a reused wire tool ID local to its message after a %s tool",
    async (status) => {
      const first: UIMessageChunk[] = [
        { messageId: "first", type: "start" },
        sourceA,
        ...(status === "complete"
          ? [
              toolInput("a", "first"),
              {
                output: "Done",
                toolCallId: "a",
                type: "tool-output-available",
              } as const,
            ]
          : [
              {
                toolCallId: "a",
                toolName: "lookup",
                type: "tool-input-start",
              } as const,
            ]),
        { type: "finish" },
      ];
      const second: UIMessageChunk[] = [
        { messageId: "second", type: "start" },
        ...(status === "complete"
          ? [
              {
                toolCallId: "a",
                toolName: "lookup",
                type: "tool-input-start",
              } as const,
            ]
          : []),
        toolInput("a", "second"),
        requestApproval("a"),
        { type: "finish" },
      ];
      const messages = await Promise.all([
        sdkMessage(first),
        sdkMessage(second),
      ]);
      const projection = projectAISdkMessages(messages, { streamId: "chat" });
      expect(projection.problems).toEqual([]);
      expect(historyPartIds(projection.snapshot)).toEqual([
        ["a", "a:2"],
        ["a"],
      ]);
      expectPendingApproval(projection.snapshot, "a");

      const replay = assertRecordedReplay([...first, ...second]);
      expect(historyPartIds(replay)).toEqual(
        historyPartIds(projection.snapshot),
      );
      expect(replay.interrupts).toEqual(projection.snapshot.interrupts);
      expect(replay.messages[1]?.parts[0]).toMatchObject({ input: "second" });
    },
  );

  it("allocates a tool before an inline citation attached at text-end", async () => {
    const first: UIMessageChunk[] = [
      { messageId: "first", type: "start" },
      toolInput("a:2", "first"),
      { type: "finish" },
    ];
    const tool = [toolInput("a", "second"), requestApproval("a")];
    const textEnd: UIMessageChunk = {
      citations: [
        {
          source: {
            id: "a",
            sourceType: "url",
            type: "source",
            url: sourceA.url,
          },
        },
      ],
      id: "second:0",
      type: "text-end",
    };
    const opening: UIMessageChunk[] = [
      { messageId: "second", type: "start" },
      { id: "second:0", type: "text-start" },
    ];
    const second: UIMessageChunk[] = [
      ...opening,
      ...tool,
      textEnd,
      { type: "finish" },
    ];
    const messages = await Promise.all([sdkMessage(first), sdkMessage(second)]);
    // The SDK stores the citation on the text part and discards its arrival position.
    expect(
      await sdkMessage([...opening, textEnd, ...tool, { type: "finish" }]),
    ).toEqual(messages[1]);

    const replay = assertRecordedReplay([...first, ...second]);
    expect(historyPartIds(replay)).toEqual([["a:2"], ["second:0", "a", "a:2"]]);
    expectPendingApproval(replay, "a");

    const projection = projectAISdkMessages(messages, { streamId: "chat" });
    expect(projection.problems).toEqual([]);
    expect(historyPartIds(projection.snapshot)).toEqual(historyPartIds(replay));
    expect(projection.snapshot.interrupts).toEqual(replay.interrupts);
  });

  it("allocates inline citations after tools from later steps", async () => {
    const chunks: UIMessageChunk[] = [
      { messageId: "m", type: "start" },
      { type: "start-step" },
      { id: "m:1", type: "text-start" },
      {
        citations: [
          {
            source: {
              id: "a",
              sourceType: "url",
              type: "source",
              url: sourceA.url,
            },
          },
        ],
        id: "m:1",
        type: "text-end",
      },
      { type: "finish-step" },
      { type: "start-step" },
      toolInput("a", "lookup"),
      requestApproval("a"),
      { type: "finish-step" },
      { type: "finish" },
    ];
    const projection = projectAISdkMessages([await sdkMessage(chunks)], {
      streamId: "chat",
    });
    const replay = assertRecordedReplay(chunks);
    expect(projection.problems).toEqual([]);
    expect(historyPartIds(replay)).toEqual([["m:1", "a", "a:2"]]);
    expect(historyPartIds(projection.snapshot)).toEqual(historyPartIds(replay));
    expectPendingApproval(replay, "a");
    expect(sourceParts(replay)).toEqual([
      { kind: "source", partId: "a:2", url: sourceA.url },
    ]);
    expect(projection.snapshot.interrupts).toEqual(replay.interrupts);
    expect(sourceParts(projection.snapshot)).toEqual(sourceParts(replay));
  });

  it.each(["a:2", "a"])(
    "agrees on a citation followed by a tool with prior call %s",
    async (priorCallId) => {
      const first: UIMessageChunk[] = [
        { messageId: "first", type: "start" },
        toolInput(priorCallId, "first"),
        {
          output: "Done",
          toolCallId: priorCallId,
          type: "tool-output-available",
        },
        { type: "finish" },
      ];
      const second: UIMessageChunk[] = [
        { messageId: "second", type: "start" },
        { type: "start-step" },
        { id: "second:1", type: "text-start" },
        citeUrl("second:1", "a", sourceA.url),
        toolInput("a", "second"),
        requestApproval("a"),
        { type: "finish-step" },
        { type: "finish" },
      ];
      const messages = await Promise.all([
        sdkMessage(first),
        sdkMessage(second),
      ]);
      const projection = projectAISdkMessages(messages, { streamId: "chat" });
      const normalizer = createAISdkChunkNormalizer("chat");
      const problems = [...first, ...second].flatMap(
        (chunk) => normalizer.push(chunk).problem ?? [],
      );
      const { snapshot } = normalizer.checkpoint();
      const duplicate = priorCallId === "a";
      expect(problems.map(({ code }) => code)).toEqual(
        duplicate ? ["invalid-transition", "unknown-ai-sdk-tool"] : [],
      );
      expect(projection.problems.map(({ code }) => code)).toEqual(
        duplicate ? ["invalid-transition"] : [],
      );
      expect(historyPartIds(snapshot)).toEqual(
        duplicate
          ? [["a"], ["second:1", "a"]]
          : [["a:2"], ["second:1", "a", "a:2"]],
      );
      expect(historyPartIds(projection.snapshot)).toEqual(
        historyPartIds(snapshot),
      );
      expect(sourceParts(snapshot)).toEqual([
        { kind: "source", partId: duplicate ? "a" : "a:2", url: sourceA.url },
      ]);
      expect(sourceParts(projection.snapshot)).toEqual(sourceParts(snapshot));
      if (duplicate) expect(snapshot.interrupts).toEqual([]);
      else expectPendingApproval(snapshot, "a");
      expect(projection.snapshot.interrupts).toEqual(snapshot.interrupts);
    },
  );

  it.each([
    { field: "URL", source: { ...sourceA, url: "https://example.com/b" } },
    { field: "title", source: { ...sourceA, title: "Standalone" } },
  ])(
    "reports a conflicting $field and keeps the standalone source",
    async ({ source }) => {
      const other = { ...sourceA, sourceId: "other" };
      const chunks: UIMessageChunk[] = [
        { messageId: "m", type: "start" },
        { type: "start-step" },
        { id: "m:1", type: "text-start" },
        citeUrl("m:1", "a", sourceA.url),
        { id: "m:2", type: "text-start" },
        citeUrl("m:2", other.sourceId, other.url),
        source,
        source,
        toolInput("a", "lookup"),
        requestApproval("a"),
        { type: "finish-step" },
        { type: "start-step" },
        other,
        { type: "finish" },
      ];
      const projection = projectAISdkMessages([await sdkMessage(chunks)], {
        streamId: "chat",
      });
      const normalizer = createAISdkChunkNormalizer("chat");
      const results = chunks.map(normalizer.push);
      const { snapshot } = normalizer.checkpoint();
      expect(results.flatMap(({ problem }) => problem ?? [])).toEqual([
        {
          code: "conflicting-ai-sdk-source",
          message: 'Conflicting source "a" in message "m".',
        },
      ]);
      expect(projection.problems).toEqual(
        results.flatMap(({ problem }) => problem ?? []),
      );
      expect(results.find(({ problem }) => problem)).toBe(results.at(-1));
      expect(results.at(-1)?.events).toMatchObject([
        { messageId: "m", type: "message.finish" },
      ]);
      expect(sourceParts(snapshot)).toEqual([
        {
          kind: "source",
          partId: "a",
          ...("title" in source ? { title: source.title } : {}),
          url: source.url,
        },
        { kind: "source", partId: other.sourceId, url: other.url },
      ]);
      expect(sourceParts(projection.snapshot)).toEqual(sourceParts(snapshot));
      expect(historyPartIds(snapshot)).toEqual([
        ["m:1", "m:2", "a", "a:2", other.sourceId],
      ]);
      expect(historyPartIds(projection.snapshot)).toEqual(
        historyPartIds(snapshot),
      );
      expectPendingApproval(snapshot, "a:2");
      expect(projection.snapshot.interrupts).toEqual(snapshot.interrupts);
    },
  );

  it("keeps the tool and approval when text spans steps before a clashing tool", async () => {
    const first: UIMessageChunk[] = [
      { messageId: "first", type: "start" },
      toolInput("a:2", "first"),
      { output: "Done", toolCallId: "a:2", type: "tool-output-available" },
      { type: "finish" },
    ];
    const second: UIMessageChunk[] = [
      { messageId: "second", type: "start" },
      { type: "start-step" },
      { id: "second:1", type: "text-start" },
      { type: "finish-step" },
      { type: "start-step" },
      citeUrl("second:1", "a", sourceA.url),
      toolInput("a", "second"),
      requestApproval("a"),
      { type: "finish-step" },
      { type: "finish" },
    ];
    const messages = await Promise.all([sdkMessage(first), sdkMessage(second)]);
    const projection = projectAISdkMessages(messages, { streamId: "chat" });
    const replay = assertRecordedReplay([...first, ...second]);
    expect(projection.problems).toEqual([]);
    expect(historyPartIds(replay)).toEqual([["a:2"], ["second:1", "a", "a:2"]]);
    expect(historyPartIds(projection.snapshot)).toEqual(historyPartIds(replay));
    expectPendingApproval(replay, "a");
    expect(projection.snapshot.interrupts).toEqual(replay.interrupts);
    expect(sourceParts(replay)).toEqual([
      { kind: "source", partId: "a:2", url: sourceA.url },
    ]);
    expect(sourceParts(projection.snapshot)).toEqual(sourceParts(replay));
  });

  it("keeps the standalone URL when a conflicting citation spans steps", async () => {
    const chunks: UIMessageChunk[] = [
      { messageId: "m", type: "start" },
      { type: "start-step" },
      { id: "m:1", type: "text-start" },
      { type: "finish-step" },
      { type: "start-step" },
      citeUrl("m:1", "a", sourceA.url),
      sourceB,
      { type: "finish" },
    ];
    const projection = projectAISdkMessages([await sdkMessage(chunks)], {
      streamId: "chat",
    });
    const normalizer = createAISdkChunkNormalizer("chat");
    const problems = chunks.flatMap(
      (chunk) => normalizer.push(chunk).problem ?? [],
    );
    const { snapshot } = normalizer.checkpoint();
    expect(problems).toEqual([sourceConflict("m", "a")]);
    expect(projection.problems).toEqual(problems);
    expect(historyPartIds(projection.snapshot)).toEqual(
      historyPartIds(snapshot),
    );
    expect(sourceParts(snapshot)).toEqual([
      { kind: "source", partId: "a", url: sourceB.url },
    ]);
    expect(sourceParts(projection.snapshot)).toEqual(sourceParts(snapshot));
    expect(projection.snapshot.interrupts).toEqual(snapshot.interrupts);
  });

  it("reports repeated standalone conflicts once, including after restore", async () => {
    const opening: UIMessageChunk[] = [
      { messageId: "m", type: "start" },
      sourceA,
      sourceB,
    ];
    const ending: UIMessageChunk[] = [sourceB, { type: "finish" }];
    const projection = projectAISdkMessages(
      [await sdkMessage([...opening, ...ending])],
      { streamId: "chat" },
    );
    const normalizer = createAISdkChunkNormalizer("chat");
    const problems = opening.flatMap(
      (chunk) => normalizer.push(chunk).problem ?? [],
    );
    const resumed = createAISdkChunkNormalizer(
      structuredClone(normalizer.checkpoint()),
    );
    ending.forEach((chunk) => {
      const result = resumed.push(chunk);
      expect(result).toEqual(normalizer.push(chunk));
      if (result.problem) problems.push(result.problem);
    });
    const { snapshot } = resumed.checkpoint();
    expect(problems).toEqual([sourceConflict("m", "a")]);
    expect(projection.problems).toEqual(problems);
    expect(historyPartIds(projection.snapshot)).toEqual(
      historyPartIds(snapshot),
    );
    expect(sourceParts(snapshot)).toEqual([
      { kind: "source", partId: "a", url: sourceA.url },
    ]);
    expect(sourceParts(projection.snapshot)).toEqual(sourceParts(snapshot));
    expect(projection.snapshot.interrupts).toEqual(snapshot.interrupts);
  });

  it.each([
    { boundary: "finish", terminal: { type: "finish" } },
    { boundary: "abort", terminal: { type: "abort" } },
    {
      boundary: "next message",
      terminal: { messageId: "next", type: "start" },
    },
  ] satisfies { boundary: string; terminal: UIMessageChunk }[])(
    "keeps message citation order through steps and restore until $boundary",
    async ({ terminal }) => {
      const opening: UIMessageChunk[] = [
        { messageId: "m", type: "start" },
        { type: "start-step" },
        { id: "m:1", type: "text-start" },
        { id: "m:2", type: "text-start" },
        citeUrl("m:2", "a", sourceA.url),
      ];
      const ending: UIMessageChunk[] = [
        { type: "finish-step" },
        { type: "start-step" },
        citeUrl("m:1", "ref", sourceA.url),
        { ...sourceB, sourceId: "ref" },
        toolInput("a", "lookup"),
        requestApproval("a"),
        { type: "finish-step" },
      ];
      const chunks = [...opening, ...ending];
      const normalizer = createAISdkChunkNormalizer("chat");
      opening.forEach((chunk) => {
        expect(normalizer.push(chunk).problem).toBeUndefined();
      });
      const resumed = createAISdkChunkNormalizer(
        structuredClone(normalizer.checkpoint()),
      );
      ending.forEach((chunk) => {
        const result = resumed.push(chunk);
        expect(result.problem).toBeUndefined();
        expect(result).toEqual(normalizer.push(chunk));
      });
      const message = await sdkMessage(chunks);
      const streaming = projectAISdkMessages([message], {
        status: "streaming",
        streamId: "chat",
      });
      const standalone = { kind: "source", partId: "ref", url: sourceB.url };
      expect(streaming.problems).toEqual([]);
      expect(sourceParts(streaming.snapshot)).toEqual([standalone]);
      expect(sourceParts(resumed.checkpoint().snapshot)).toEqual([standalone]);

      const result = resumed.push(terminal);
      expect(result).toEqual(normalizer.push(terminal));
      expect(result.problem).toEqual(sourceConflict("m", "ref"));
      const messages =
        terminal.type === "start"
          ? [
              message,
              { id: "next", parts: [], role: "assistant" } satisfies UIMessage,
            ]
          : [message];
      const projection = projectAISdkMessages(messages, {
        ...(terminal.type === "abort" && { status: "aborted" }),
        streamId: "chat",
      });
      expect(projection.problems).toEqual([result.problem]);
      expect(historyPartIds(result.snapshot)[0]).toEqual([
        "m:1",
        "m:2",
        "ref",
        "a",
        "a:2",
      ]);
      expect(historyPartIds(projection.snapshot)).toEqual(
        historyPartIds(result.snapshot),
      );
      expectPendingApproval(result.snapshot, "a");
      expect(projection.snapshot.interrupts).toEqual(
        result.snapshot.interrupts,
      );
      expect(sourceParts(result.snapshot)).toEqual([
        standalone,
        { kind: "source", partId: "a:2", url: sourceA.url },
      ]);
      expect(sourceParts(projection.snapshot)).toEqual(
        sourceParts(result.snapshot),
      );
    },
  );

  it("restores buffered citations and allocates them in text part order", async () => {
    const second = "https://example.com/b";
    const opening: UIMessageChunk[] = [
      { messageId: "m", type: "start" },
      { type: "start-step" },
      { id: "m:1", type: "text-start" },
      { id: "m:2", type: "text-start" },
      citeUrl("m:2", "b", second),
    ];
    const ending: UIMessageChunk[] = [
      citeUrl("m:1", "a", sourceA.url),
      toolInput("b", "lookup"),
      requestApproval("b"),
      { type: "finish" },
    ];
    const normalizer = createAISdkChunkNormalizer("chat");
    opening.forEach((chunk) => {
      expect(normalizer.push(chunk).problem).toBeUndefined();
    });
    const checkpoint = JSON.parse(
      JSON.stringify(normalizer.checkpoint()),
    ) as ReturnType<typeof normalizer.checkpoint>;
    expect(sourceParts(checkpoint.snapshot)).toEqual([]);
    const streaming = projectAISdkMessages([await sdkMessage(opening)], {
      status: "streaming",
      streamId: "chat",
    });
    expect(sourceParts(streaming.snapshot)).toEqual([]);
    const resumed = createAISdkChunkNormalizer(checkpoint);
    ending.forEach((chunk) => {
      const result = resumed.push(chunk);
      expect(result.problem).toBeUndefined();
      expect(result).toEqual(normalizer.push(chunk));
    });
    const { snapshot } = resumed.checkpoint();
    const projection = projectAISdkMessages(
      [await sdkMessage([...opening, ...ending])],
      { streamId: "chat" },
    );
    expect(projection.problems).toEqual([]);
    expect(historyPartIds(snapshot)).toEqual([["m:1", "m:2", "b", "a", "b:2"]]);
    expect(historyPartIds(projection.snapshot)).toEqual(
      historyPartIds(snapshot),
    );
    expect(sourceParts(snapshot)).toEqual([
      { kind: "source", partId: "a", url: sourceA.url },
      { kind: "source", partId: "b:2", url: second },
    ]);
    expect(sourceParts(projection.snapshot)).toEqual(sourceParts(snapshot));
    expectPendingApproval(snapshot, "b");
    expect(projection.snapshot.interrupts).toEqual(snapshot.interrupts);
  });

  it("releases a rejected tool ID so the next source can claim it", async () => {
    const first: UIMessageChunk[] = [
      { messageId: "first", type: "start" },
      sourceA,
      toolInput("a", "first"),
      { type: "finish" },
    ];
    const second: UIMessageChunk[] = [
      { messageId: "second", type: "start" },
      { ...sourceA, sourceId: "earlier" },
      toolInput("a:2", "rejected"),
      { ...sourceA, sourceId: "a:2" },
      toolInput("a", "second"),
      requestApproval("a"),
      { type: "finish" },
    ];
    const messages = await Promise.all([sdkMessage(first), sdkMessage(second)]);
    const projection = projectAISdkMessages(messages, { streamId: "chat" });
    expect(projection.problems).toMatchObject([{ code: "invalid-transition" }]);
    expect(historyPartIds(projection.snapshot)).toEqual([
      ["a", "a:2"],
      ["earlier", "a:2", "a"],
    ]);
    expectPendingApproval(projection.snapshot, "a");

    const normalizer = createAISdkChunkNormalizer("chat");
    const results = [...first, ...second].map(normalizer.push);
    expect(results.flatMap(({ problem }) => problem?.code ?? [])).toEqual([
      "invalid-transition",
    ]);
    const { snapshot } = normalizer.checkpoint();
    expect(historyPartIds(snapshot)).toEqual(
      historyPartIds(projection.snapshot),
    );
    expect(snapshot.interrupts).toEqual(projection.snapshot.interrupts);
  });

  it("submits a denial through the real Chat and keeps it pending locally", async () => {
    const message = await sdkMessage(firstTurn);
    const chat = new Chat<UIMessage>({ messages: [message] });
    await respondToAISdkApproval(chat, "approval", {
      action: "deny",
      reason: "Skip",
    });
    expect(
      chat.messages[0]?.parts.find((part) => part.type === "tool-lookup"),
    ).toMatchObject({
      approval: { approved: false, id: "approval", reason: "Skip" },
      state: "approval-responded",
    });
    expect(
      projectAISdkMessages(chat.messages, { streamId: chat.id }).snapshot
        .interrupts[0]?.decision,
    ).toBeUndefined();
  });

  it.each(["user", "assistant"] as const)(
    "keeps a client-authored %s acknowledgement pending when the transport fails",
    async (role) => {
      const message = await sdkMessage(firstTurn);
      const offline = new Error("Offline");
      const chat = new Chat<UIMessage>({
        messages: [message],
        transport: {
          reconnectToStream: () => Promise.resolve(null),
          sendMessages: () => Promise.reject(offline),
        },
      });
      await chat.sendMessage({
        parts: [
          {
            data: { approved: true, id: "approval" },
            type: "data-agent-approval-ack",
          },
        ],
        role,
      });
      expect(chat.error).toBe(offline);
      expect(chat.messages.at(-1)).toMatchObject({ role });
      const { problems, snapshot } = projectAISdkMessages(chat.messages, {
        error: offline,
        isTrustedApprovalAck: () => role === "user",
        status: chat.status,
        streamId: chat.id,
      });
      expect(problems).toEqual([]);
      expect(snapshot.interrupts).toMatchObject([{ id: "approval" }]);
      expect(snapshot.interrupts[0]?.decision).toBeUndefined();
    },
  );

  it("keeps an acknowledgement added through client message state pending", async () => {
    const message = await sdkMessage(firstTurn);
    const chat = new Chat<UIMessage>({ messages: [message] });
    chat.messages = [
      {
        ...message,
        parts: [
          ...message.parts,
          {
            data: { approved: true, id: "approval" },
            type: "data-agent-approval-ack",
          },
        ],
      },
    ];
    const { problems, snapshot } = projectAISdkMessages(chat.messages, {
      status: chat.status,
      streamId: chat.id,
    });
    expect(problems).toEqual([]);
    expect(snapshot.interrupts).toMatchObject([{ id: "approval" }]);
    expect(snapshot.interrupts[0]?.decision).toBeUndefined();
  });

  it("projects and replays citations once per source ID and message", async () => {
    const citation = {
      source: {
        id: "0",
        sourceType: "url",
        type: "source",
        url: "https://example.com/reference",
      },
      startIndex: 0,
    } as const;
    const document = {
      source: {
        filename: "notes.pdf",
        id: "document",
        mediaType: "application/pdf",
        sourceType: "document",
        title: "Notes",
        type: "source",
      },
    } as const;
    const chunks: UIMessageChunk[] = [
      { messageId: "source", type: "start" },
      { id: "source:0", type: "text-start" },
      { delta: "References", id: "source:0", type: "text-delta" },
      {
        citations: [
          { source: { ...citation.source, url: "javascript:alert(1)" } },
          citation,
          citation,
          document,
        ],
        id: "source:0",
        type: "text-end",
      },
      { sourceId: "0", type: "source-url", url: citation.source.url },
      { type: "finish" },
    ];
    const message = await sdkMessage(chunks);
    const snapshots = [
      assertRecordedReplay(chunks),
      projectAISdkMessages([message], { streamId: "chat" }).snapshot,
    ];
    snapshots.forEach((frame) => {
      expect(frame.messages[0]?.parts).toMatchObject([
        { kind: "text", partId: "source:0", text: "References" },
        { kind: "source", partId: "0", url: citation.source.url },
        { filename: "notes.pdf", kind: "source", title: "Notes" },
      ]);
      const normalizer = createAISdkChunkNormalizer(frame);
      normalizer.push({ messageId: "source", type: "start" });
      const duplicate = normalizer.push({
        sourceId: "0",
        type: "source-url",
        url: citation.source.url,
      });
      expect(duplicate.events).toEqual([]);
      normalizer.push({ messageId: "another-message", type: "start" });
      const next = normalizer.push({
        sourceId: "0",
        type: "source-url",
        url: citation.source.url,
      });
      expect(next.events).toMatchObject([
        { messageId: "another-message", type: "source.add" },
      ]);
    });
  });

  it("hydrates streaming text input without adding JSON quotes", () => {
    const message: UIMessage = {
      id: "input",
      parts: [
        {
          input: "abc",
          inputEncoding: "text",
          state: "input-streaming",
          toolCallId: "call",
          type: "tool-lookup",
        },
      ],
      role: "assistant",
    };
    const { problems, snapshot } = projectAISdkMessages([message], {
      status: "streaming",
      streamId: "chat",
    });
    expect(problems).toEqual([]);
    expect(snapshot.messages[0]?.parts).toMatchObject([
      { argsText: "abc", encoding: "text", kind: "tool" },
    ]);
  });

  it("validates unknown data and unsupported outputs and reports orphan updates", async () => {
    const chunks: UIMessageChunk[] = [
      { type: "start" },
      {
        sourceId: "unsafe",
        title: "Plain source",
        type: "source-url",
        url: "javascript:alert(1)",
      },
      {
        errorText: "Invalid query",
        input: { query: false },
        toolCallId: "bad",
        toolName: "query",
        type: "tool-input-error",
      },
      {
        input: {},
        toolCallId: "fails",
        toolName: "lookup",
        type: "tool-input-available",
      },
      {
        errorText: "Unavailable",
        toolCallId: "fails",
        type: "tool-output-error",
      },
      {
        input: {},
        toolCallId: "fallback",
        toolName: "lookup",
        type: "tool-input-available",
      },
      {
        output: new Date(0),
        toolCallId: "fallback",
        type: "tool-output-available",
      },
      {
        data: { count: 0 },
        transient: true,
        type: "data-agent-state-snapshot",
      },
      {
        data: [{ op: "replace", path: "/count", value: 1 }],
        type: "data-agent-state-patch",
      },
      { type: "finish" },
    ];
    const replay = assertRecordedReplay(chunks);
    expect(replay.messages).toMatchObject([
      {
        id: "assistant:1",
        parts: [
          { title: "Plain source" },
          {
            result: {
              failedInput: { query: false },
              stage: "input",
              status: "error",
            },
          },
          {
            result: {
              error: { message: "Unavailable" },
              stage: "output",
              status: "error",
            },
          },
          {
            result: {
              output: "Tool output is unavailable.",
              status: "complete",
            },
          },
        ],
        status: "complete",
      },
    ]);
    expect(replay.messages[0]?.parts[0]).not.toHaveProperty("url");
    expect(replay.state).toEqual({ count: 1 });

    const sdk = await sdkMessage(chunks);
    const projection = projectAISdkMessages([sdk], { streamId: "chat" });
    expect(projection.snapshot.messages[0]?.parts[1]).toMatchObject({
      result: { error: { message: "Invalid query" }, status: "error" },
    });
    expect(projection.problems).toMatchObject([{ code: "invalid-patch" }]);

    const normalizer = createAISdkChunkNormalizer(replay);
    const orphan = normalizer.push({
      output: 42,
      toolCallId: "unknown",
      type: "tool-output-available",
    });
    expect(orphan).toMatchObject({
      events: [],
      problem: { code: "unknown-ai-sdk-tool" },
    });
    expect(orphan.snapshot).toBe(replay);
    const malformed = normalizer.push({
      data: [{ op: "replace", path: "/count" }],
      type: "data-agent-state-patch",
    });
    expect(malformed).toMatchObject({
      events: [],
      problem: { code: "invalid-ai-sdk-data" },
    });
    expect(malformed.snapshot).toBe(replay);
  });

  it("settles a partially streamed message on error and abort", () => {
    const partial: UIMessageChunk[] = [
      { id: "t", type: "text-start" },
      { delta: "Partial", id: "t", type: "text-delta" },
    ];
    const failed = assertRecordedReplay([
      ...partial,
      { errorText: "Network error", type: "error" },
    ]);
    expect(failed).toMatchObject({
      error: { message: "Network error" },
      messages: [{ status: "error" }],
    });
    const aborted = assertRecordedReplay([
      ...partial,
      { type: "abort" },
      { type: "finish" },
    ]);
    expect(aborted.messages).toMatchObject([
      { parts: [{ streaming: false, text: "Partial" }], status: "aborted" },
    ]);
  });
});
