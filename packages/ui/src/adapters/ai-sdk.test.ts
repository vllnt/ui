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

function requestApproval(
  toolCallId: string,
  approvalId = "next-approval",
): UIMessageChunk {
  return {
    approvalDescriptor: { opaque: true },
    approvalId,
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
      { kind: "text", partId: "m:text:0", streaming: false, text: "Hello" },
      {
        kind: "reasoning",
        partId: "m:reasoning:0",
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
      { partId: "m:text:0", text: "Hello" },
      { partId: "m:reasoning:0", text: "Context" },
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
      { partId: "m:text:1", text: " again" },
    ]);
    expect(final?.messages[0]?.parts[0]).toBe(snapshot.messages[0]?.parts[0]);
    expect(final?.interrupts[0]?.decision).toEqual({
      action: "deny",
      reason: "Skip",
    });
    expect(projected.interrupts[0]?.decision).toBeUndefined();
    const continuous = assertRecordedReplay([...firstTurn, ...continuation]);
    expect(continuous.messages[0]?.parts[0]).toMatchObject({
      partId: "m:text:0",
      text: "Hello",
    });
    expect(continuous.messages[0]?.parts.at(-1)).toMatchObject({
      partId: "m:text:1",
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

  it("continues text and reasoning after restoring wire mappings", () => {
    const record = createAISdkChunkNormalizer("chat");
    const opening: UIMessageChunk[] = [
      { messageId: "m", type: "start" },
      { id: "source:notes", type: "text-start" },
      { delta: "Before", id: "source:notes", type: "text-delta" },
      { id: "source:context", type: "reasoning-start" },
      { delta: "Some", id: "source:context", type: "reasoning-delta" },
    ];
    opening.forEach((chunk) => {
      expect(record.push(chunk).problem).toBeUndefined();
    });
    const checkpoint = structuredClone(record.checkpoint());
    const normalizer = createAISdkChunkNormalizer(checkpoint);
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
    expect(checkpoint.snapshot.messages[0]?.parts).toMatchObject([
      { kind: "text", partId: "m:text:0", streaming: true },
      { kind: "reasoning", partId: "m:reasoning:0", streaming: true },
    ]);
    expect(results.at(-1)?.snapshot.messages[0]?.parts).toMatchObject([
      { partId: "m:text:0", streaming: false, text: "Before and after" },
      { partId: "m:reasoning:0", streaming: false, text: "Some context" },
    ]);
  });

  it.each([{ sourceFirst: true }, { sourceFirst: false }])(
    "keeps tool IDs independent of content IDs across restore and continuation ($sourceFirst)",
    async ({ sourceFirst }) => {
      const id = "m:text:0";
      const next = "m:text:1";
      const source = { ...sourceA, sourceId: id };
      const nextSource = { ...sourceB, sourceId: next };
      const opening: UIMessageChunk[] = [
        { messageId: "m", type: "start" },
        ...(sourceFirst ? [source] : []),
        { id, type: "text-start" },
        { id, type: "reasoning-start" },
        ...(sourceFirst ? [] : [source]),
        toolInput(id, "first"),
      ];
      const ending: UIMessageChunk[] = [
        { delta: "First", id, type: "text-delta" },
        { delta: "Context", id, type: "reasoning-delta" },
        { id, type: "text-end" },
        { id, type: "reasoning-end" },
        { output: "Done", toolCallId: id, type: "tool-output-available" },
        { type: "finish" },
      ];
      const continuation: UIMessageChunk[] = [
        { messageId: "m", type: "start" },
        source,
        { id: next, type: "text-start" },
        { delta: "Second", id: next, type: "text-delta" },
        { id: next, type: "text-end" },
        { id, type: "reasoning-start" },
        { delta: "More", id, type: "reasoning-delta" },
        { id, type: "reasoning-end" },
        nextSource,
        toolInput(next, "second"),
        requestApproval(next),
        { type: "finish" },
      ];
      const initial = await sdkMessage([...opening, ...ending]);
      const combined = await sdkMessage(continuation, initial);
      const projection = projectAISdkMessages([combined], { streamId: "chat" });
      const uninterrupted = createAISdkChunkNormalizer("chat");
      opening.forEach((chunk) => {
        expect(uninterrupted.push(chunk).problem).toBeUndefined();
      });
      const replay = createAISdkChunkNormalizer(
        structuredClone(uninterrupted.checkpoint()),
      );
      [...ending, ...continuation].forEach((chunk) => {
        const result = replay.push(chunk);
        expect(result.problem).toBeUndefined();
        expect(result).toEqual(uninterrupted.push(chunk));
      });
      const { snapshot } = replay.checkpoint();
      const expected = [
        ...(sourceFirst
          ? [id, `${id}:2`, "m:reasoning:0"]
          : [id, "m:reasoning:0", `${id}:2`]),
        id,
        next,
        "m:reasoning:1",
        `${next}:2`,
        next,
      ];
      expect(historyPartIds(snapshot)).toEqual([expected]);
      expect(sourceParts(snapshot)).toEqual([
        {
          kind: "source",
          partId: sourceFirst ? id : `${id}:2`,
          url: source.url,
        },
        { kind: "source", partId: `${next}:2`, url: nextSource.url },
      ]);
      expectPendingApproval(snapshot, next);
      expect(projection.problems).toEqual([]);
      expect(projection.snapshot.messages).toEqual(snapshot.messages);
      expect(projection.snapshot.interrupts).toEqual(snapshot.interrupts);
    },
  );

  it("rejects a duplicate tool ID across messages without binding it to the later message", async () => {
    const first: UIMessageChunk[] = [
      { messageId: "first", type: "start" },
      sourceA,
      toolInput("a", "first"),
      { output: "Done", toolCallId: "a", type: "tool-output-available" },
      { type: "finish" },
    ];
    const second: UIMessageChunk[] = [
      { messageId: "second", type: "start" },
      toolInput("a", "duplicate"),
      sourceB,
      toolInput("new", "second"),
      requestApproval("new"),
      { type: "finish" },
    ];
    const messages = await Promise.all([sdkMessage(first), sdkMessage(second)]);
    const projection = projectAISdkMessages(messages, { streamId: "chat" });
    const normalizer = createAISdkChunkNormalizer("chat");
    const results = [...first, ...second].map(normalizer.push);
    const checkpoint = normalizer.checkpoint();
    expect(
      checkpoint.partIds[1]?.[1].map((binding) => binding.slice(0, 3)),
    ).toEqual([
      ["source", "a", "a"],
      ["tool", "new", "new"],
    ]);
    expect(results.flatMap(({ problem }) => problem ?? [])).toMatchObject([
      { code: "invalid-transition" },
    ]);
    expect(projection.problems).toMatchObject([{ code: "invalid-transition" }]);
    expect(historyPartIds(checkpoint.snapshot)).toEqual([
      ["a", "a"],
      ["a", "new"],
    ]);
    expect(projection.snapshot.messages).toEqual(checkpoint.snapshot.messages);
    expectPendingApproval(checkpoint.snapshot, "new");
    expect(projection.snapshot.interrupts).toEqual(
      checkpoint.snapshot.interrupts,
    );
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
    {
      cite: true,
      continueMessage: true,
      scenario: "an approval continuation",
      standalone: false,
    },
    {
      cite: true,
      continueMessage: true,
      scenario: "a standalone source after an approval continuation",
      standalone: true,
    },
    {
      cite: false,
      continueMessage: false,
      scenario: "an SDK text part without its wire ID",
      standalone: false,
    },
  ])(
    "keeps tool and source parity for $scenario",
    async ({ cite, continueMessage, standalone }) => {
      const earlier: UIMessageChunk[] = [
        { messageId: "earlier", type: "start" },
        toolInput("a:2", "earlier"),
        { output: "Done", toolCallId: "a:2", type: "tool-output-available" },
        { type: "finish" },
      ];
      const textId = cite ? "text" : "a";
      const ack = { approved: true, id: "approved" };
      const opening: UIMessageChunk[] = [
        { messageId: "m", type: "start" },
        { id: textId, type: "text-start" },
        { delta: "Answer", id: textId, type: "text-delta" },
        cite
          ? citeUrl(textId, "a", sourceA.url)
          : { id: textId, type: "text-end" },
        ...(continueMessage
          ? [
              toolInput("prior", "first"),
              requestApproval("prior", ack.id),
              { type: "finish" } as const,
            ]
          : []),
      ];
      const continuation: UIMessageChunk[] = [
        ...(continueMessage
          ? [
              { messageId: "m", type: "start" } as const,
              {
                data: ack,
                id: "confirmed",
                type: "data-agent-approval-ack",
              } as const,
            ]
          : []),
        ...(standalone ? [sourceB] : []),
        toolInput("a", "second"),
        requestApproval("a"),
        { type: "finish" },
      ];
      const prior = await sdkMessage(earlier);
      const message = continueMessage
        ? await sdkMessage(continuation, await sdkMessage(opening))
        : await sdkMessage([...opening, ...continuation]);
      const projection = projectAISdkMessages([prior, message], {
        isTrustedApprovalAck: (id, data) =>
          id === "m" && JSON.stringify(data) === JSON.stringify(ack),
        streamId: "chat",
      });
      const normalizer = createAISdkChunkNormalizer("chat");
      const results = [...earlier, ...opening, ...continuation].map(
        normalizer.push,
      );
      const { snapshot } = normalizer.checkpoint();

      const expectedSources = standalone
        ? [{ kind: "source", partId: "a", url: sourceB.url }]
        : [];
      if (standalone) {
        expect(sourceParts(snapshot)).toEqual(expectedSources);
        expect(sourceParts(projection.snapshot)).toEqual(expectedSources);
      }
      const nextApproval = { callId: "a", id: "next-approval" };
      expect(snapshot.interrupts).toContainEqual(
        expect.objectContaining(nextApproval),
      );
      expect(projection.snapshot.interrupts).toEqual(snapshot.interrupts);
      expect(results.flatMap(({ problem }) => problem ?? [])).toEqual([]);
      expect(projection.problems).toEqual([]);
      expect(historyPartIds(snapshot)).toEqual([
        ["a:2"],
        [
          "m:text:0",
          ...(continueMessage ? ["prior"] : []),
          ...(standalone ? ["a"] : []),
          "a",
        ],
      ]);
      expect(historyPartIds(projection.snapshot)).toEqual(
        historyPartIds(snapshot),
      );
      expect(sourceParts(snapshot)).toEqual(expectedSources);
    },
  );

  it("normalizes empty checkpoint bindings through restore", () => {
    const normalizer = createAISdkChunkNormalizer("chat");
    normalizer.push({ messageId: "empty", type: "start" });
    normalizer.push({ type: "finish" });
    const checkpoint = structuredClone(normalizer.checkpoint());
    expect(checkpoint.partIds).toEqual([]);
    expect(createAISdkChunkNormalizer(checkpoint).checkpoint()).toEqual(
      checkpoint,
    );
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

  it("projects and replays standalone document sources", async () => {
    const document = {
      filename: "notes.pdf",
      mediaType: "application/pdf",
      sourceId: "document",
      title: "Notes",
      type: "source-document",
    } as const;
    const chunks: UIMessageChunk[] = [
      { messageId: "source", type: "start" },
      document,
      document,
      { type: "finish" },
    ];
    const projection = projectAISdkMessages([await sdkMessage(chunks)], {
      streamId: "chat",
    });
    expect(projection.problems).toEqual([]);
    const replay = assertRecordedReplay(chunks);
    expect(projection.snapshot.messages).toEqual(replay.messages);
    expect(sourceParts(replay)).toEqual([
      {
        filename: "notes.pdf",
        kind: "source",
        mediaType: "application/pdf",
        partId: "document",
        title: "Notes",
      },
    ]);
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
