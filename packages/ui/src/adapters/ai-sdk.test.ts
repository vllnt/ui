import { Chat } from "@ai-sdk/react";
import type { AgentUiSnapshot } from "@vllnt/ui-core/agent";
import { readUIMessageStream, type UIMessage, type UIMessageChunk } from "ai";
import { describe, expect, it, vi } from "vitest";

import { projectAISdkMessages, respondToAISdkApproval } from "./ai-sdk";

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
): Extract<UIMessageChunk, { type: "tool-approval-request" }> {
  return {
    approvalDescriptor: { opaque: true },
    approvalId,
    toolCallId,
    type: "tool-approval-request",
  };
}

function approvalBinding(
  { approvals }: ReturnType<typeof projectAISdkMessages>,
  id: string,
) {
  const approval = approvals.get(id);
  if (!approval) throw new Error(`Missing approval binding for ${id}.`);
  return approval;
}

async function concurrentApprovalHistory(merged: boolean) {
  const lookup = await sdkMessage([
    { messageId: "lookup-turn", type: "start" },
    { type: "start-step" },
    toolInput("a", "first"),
    requestApproval("a", "approval-a"),
    { type: "finish-step" },
    { type: "finish" },
  ]);
  const publish = await sdkMessage(
    [
      { messageId: merged ? lookup.id : "publish-turn", type: "start" },
      { type: "start-step" },
      {
        input: "second",
        toolCallId: "a",
        toolName: "publish",
        type: "tool-input-available",
      },
      requestApproval("a", "approval-a"),
      { type: "finish" },
    ],
    merged ? lookup : undefined,
  );
  return { history: merged ? [publish] : [lookup, publish], publish };
}

const lookupPart = {
  input: "first",
  toolCallId: "a",
  type: "tool-lookup",
} as const;
const approvedLookup = { approved: true, id: "approval-a" } as const;
const lookupStates = [
  {
    ...lookupPart,
    approval: { id: "approval-a" },
    state: "approval-requested",
  },
  { ...lookupPart, approval: approvedLookup, state: "approval-responded" },
  {
    ...lookupPart,
    approval: approvedLookup,
    output: "Found",
    state: "output-available",
  },
  {
    ...lookupPart,
    approval: approvedLookup,
    errorText: "Failed",
    state: "output-error",
  },
  {
    ...lookupPart,
    approval: { approved: false, id: "approval-a" },
    state: "output-denied",
  },
] as const satisfies readonly UIMessage["parts"][number][];

const approvalStateCases = lookupStates.flatMap((lookup) =>
  [false, true].map((acknowledged) => ({
    acknowledged,
    lookup,
    state: lookup.state,
  })),
);

function withLookupState(
  history: UIMessage[],
  { acknowledged, lookup }: (typeof approvalStateCases)[number],
) {
  const { approval } = lookup;
  const ack = {
    approved: "approved" in approval ? approval.approved : true,
    id: "approval-a",
  };
  const messages = history.map((message) => ({
    ...message,
    parts: message.parts.flatMap((part): UIMessage["parts"] => {
      if (part.type !== "tool-lookup") return [part];
      return acknowledged
        ? [lookup, { data: ack, type: "data-agent-approval-ack" }]
        : [lookup];
    }),
  }));
  return {
    isTrustedApprovalAck: (id: string, data: unknown) =>
      id === messages[0]?.id && data === ack,
    messages,
  };
}

function historyPartIds(snapshot: AgentUiSnapshot) {
  return snapshot.messages.map(({ parts }) =>
    parts.map((part) => (part.kind === "tool" ? part.callId : part.partId)),
  );
}

function sourceParts(snapshot: AgentUiSnapshot) {
  return snapshot.messages.flatMap(({ parts }) =>
    parts.filter(({ kind }) => kind === "source"),
  );
}

function expectPendingApproval(snapshot: AgentUiSnapshot, callId: string) {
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

async function repeatedToolMessage() {
  return sdkMessage([
    { messageId: "repeated", type: "start" },
    { type: "start-step" },
    toolInput("a", "first"),
    { output: "Found", toolCallId: "a", type: "tool-output-available" },
    { type: "finish-step" },
    { type: "start-step" },
    {
      input: "second",
      toolCallId: "a",
      toolName: "publish",
      type: "tool-input-available",
    },
    { ...requestApproval("a", "p"), reason: "Confirm the release." },
    { type: "finish" },
  ]);
}

describe("AI SDK adapter", () => {
  it("binds approval to the repeated tool invocation in its own step", async () => {
    const message = await repeatedToolMessage();
    expect(message.parts.filter((part) => "toolCallId" in part)).toMatchObject([
      { state: "output-available", toolCallId: "a", type: "tool-lookup" },
      { state: "approval-requested", toolCallId: "a", type: "tool-publish" },
    ]);
    const { problems, snapshot } = projectAISdkMessages([message], {
      streamId: "chat",
    });
    expect(problems).toEqual([]);
    expect(snapshot.messages[0]?.parts).toMatchObject([
      {
        callId: "a",
        name: "lookup",
        result: { output: "Found", status: "complete" },
      },
      { callId: "a:2", name: "publish", result: { status: "pending" } },
    ]);
    expect(snapshot.interrupts).toEqual([
      {
        actions: ["approve", "deny"],
        callId: "a:2",
        id: "p",
        prompt: "Approve publish? Confirm the release.",
      },
    ]);
  });

  it("preserves repeated tool IDs and their approvals after reload", async () => {
    const history = [await repeatedToolMessage()];
    const options = { streamId: "chat" };
    const projection = projectAISdkMessages(history, options);
    const persisted: UIMessage[] = JSON.parse(JSON.stringify(history));
    const reloaded = projectAISdkMessages(persisted, options);

    expect(reloaded.snapshot.interrupts).toMatchObject([
      { callId: "a:2", id: "p" },
    ]);
    expect(historyPartIds(reloaded.snapshot)).toEqual([["a", "a:2"]]);
    expect(reloaded).toEqual(projection);
    expect(projectAISdkMessages(history, options)).toEqual(projection);
  });

  it.each(["separate messages", "merged continuation", "JSON reload"] as const)(
    "projects reused SDK approval IDs through %s",
    async (historyShape) => {
      const sdkId = "approval-a";
      const lookup = await sdkMessage([
        { messageId: "lookup-turn", type: "start" },
        { type: "start-step" },
        toolInput("a", "first"),
        requestApproval("a", sdkId),
        { approvalId: sdkId, approved: true, type: "tool-approval-response" },
        {
          data: { approved: true, id: sdkId, reason: "Lookup confirmed" },
          type: "data-agent-approval-ack",
        },
        { output: "Found", toolCallId: "a", type: "tool-output-available" },
        { type: "finish-step" },
        { type: "finish" },
      ]);
      const separate = historyShape === "separate messages";
      const publish = await sdkMessage(
        [
          { messageId: separate ? "publish-turn" : lookup.id, type: "start" },
          { type: "start-step" },
          {
            input: "second",
            toolCallId: "a",
            toolName: "publish",
            type: "tool-input-available",
          },
          requestApproval("a", sdkId),
          { type: "finish" },
        ],
        separate ? undefined : lookup,
      );
      const history = separate ? [lookup, publish] : [publish];
      const persisted: UIMessage[] =
        historyShape === "JSON reload"
          ? JSON.parse(JSON.stringify(history))
          : history;
      const options = {
        isTrustedApprovalAck: (messageId: string) =>
          messageId === lookup.id || messageId === publish.id,
        streamId: "chat",
      };
      expect(
        persisted.flatMap(({ parts }) =>
          parts.filter((part) => "toolCallId" in part),
        ),
      ).toMatchObject([
        {
          approval: { id: sdkId },
          state: "output-available",
          type: "tool-lookup",
        },
        {
          approval: { id: sdkId },
          state: "approval-requested",
          type: "tool-publish",
        },
      ]);

      const projection = projectAISdkMessages(persisted, options);
      expect(
        projection.snapshot.messages.flatMap(({ parts }) => parts),
      ).toMatchObject([
        {
          callId: "a",
          name: "lookup",
          result: { output: "Found", status: "complete" },
        },
        { callId: "a:2", name: "publish", result: { status: "pending" } },
      ]);
      expect(projection.problems).toEqual([]);
      const [lookupApproval, publishApproval] = projection.snapshot.interrupts;
      expect(lookupApproval).toMatchObject({
        callId: "a",
        decision: { action: "approve", reason: "Lookup confirmed" },
        id: sdkId,
      });
      expect(publishApproval).toEqual({
        actions: ["approve", "deny"],
        callId: "a:2",
        id: `${sdkId}:2`,
        prompt: "Approve publish?",
      });
      expect(projectAISdkMessages(persisted, options)).toEqual(projection);

      const chat = new Chat<UIMessage>({ messages: persisted });
      const submit = vi.spyOn(chat, "addToolApprovalResponse");
      const binding = approvalBinding(projection, `${sdkId}:2`);
      expect(binding).toMatchObject({ sdkId, toolName: "publish" });
      expect(binding.ambiguity).toBeUndefined();
      await respondToAISdkApproval(chat, binding, {
        action: "approve",
        reason: "Publish confirmed",
      });
      expect(submit).toHaveBeenCalledExactlyOnceWith({
        approved: true,
        id: sdkId,
        reason: "Publish confirmed",
      });
      expect(projectAISdkMessages(chat.messages, options).snapshot).toEqual(
        projection.snapshot,
      );

      const responded = chat.messages.at(-1);
      if (!responded) throw new Error("Missing assistant response.");
      expect(responded.parts.at(-1)).toMatchObject({
        approval: { approved: true, id: sdkId },
        state: "approval-responded",
        type: "tool-publish",
      });
      const confirmed = await sdkMessage(
        [
          { messageId: responded.id, type: "start" },
          {
            data: { approved: true, id: sdkId, reason: "Publish confirmed" },
            type: "data-agent-approval-ack",
          },
          { type: "finish" },
        ],
        responded,
      );
      const acknowledged = projectAISdkMessages(
        [...chat.messages.slice(0, -1), confirmed],
        options,
      );
      expect(acknowledged.problems).toEqual([]);
      expect(acknowledged.snapshot.interrupts).toEqual([
        lookupApproval,
        {
          ...publishApproval,
          decision: { action: "approve", reason: "Publish confirmed" },
        },
      ]);
    },
  );

  describe.each([
    { merged: false, shape: "separate messages" },
    { merged: true, shape: "merged continuation" },
  ])("concurrent SDK approval reuse in $shape", ({ merged }) => {
    const ambiguity = {
      code: "ambiguous-approval-id",
      message:
        'AI SDK approval "approval-a" is shared by pending tools lookup, publish.',
      toolNames: ["lookup", "publish"],
    };

    it("blocks approve and deny without calling Chat or changing any part", async () => {
      const { history } = await concurrentApprovalHistory(merged);
      const chat = new Chat<UIMessage>({ messages: history });
      const original = structuredClone(chat.messages);
      const submit = vi.spyOn(chat, "addToolApprovalResponse");
      const projection = projectAISdkMessages(chat.messages, {
        streamId: chat.id,
      });
      expect(projection.problems).toEqual([]);
      expect(projection.snapshot.interrupts).toEqual([
        {
          actions: ["approve", "deny"],
          callId: "a",
          id: "approval-a",
          prompt: "Approve lookup?",
        },
        {
          actions: ["approve", "deny"],
          callId: "a:2",
          id: "approval-a:2",
          prompt: "Approve publish?",
        },
      ]);

      const lookup = approvalBinding(projection, "approval-a");
      const publish = approvalBinding(projection, "approval-a:2");
      expect(lookup).toMatchObject({
        ambiguity,
        sdkId: "approval-a",
        toolName: "lookup",
      });
      expect(publish).toMatchObject({
        ambiguity,
        sdkId: "approval-a",
        toolName: "publish",
      });
      const results = await Promise.all([
        respondToAISdkApproval(chat, publish, { action: "approve" }),
        respondToAISdkApproval(chat, lookup, { action: "approve" }),
        respondToAISdkApproval(chat, publish, { action: "deny" }),
        respondToAISdkApproval(chat, lookup, { action: "deny" }),
      ]);
      expect(submit).not.toHaveBeenCalled();
      expect(chat.messages).toEqual(original);
      expect(results).toEqual([ambiguity, ambiguity, ambiguity, ambiguity]);
    });

    it("reports a trusted acknowledgement and settles neither interrupt", async () => {
      const { history, publish } = await concurrentApprovalHistory(merged);
      const ack = { approved: true, id: "approval-a" };
      const confirmed: UIMessage = {
        ...publish,
        parts: [
          ...publish.parts,
          { data: ack, type: "data-agent-approval-ack" },
        ],
      };
      const chat = new Chat<UIMessage>({
        messages: [...history.slice(0, -1), confirmed],
      });
      const { problems, snapshot } = projectAISdkMessages(chat.messages, {
        isTrustedApprovalAck: (messageId, data) =>
          messageId === confirmed.id && data === ack,
        streamId: chat.id,
      });
      expect(
        snapshot.interrupts.map(({ decision, id }) => ({ decision, id })),
      ).toEqual([
        { decision: undefined, id: "approval-a" },
        { decision: undefined, id: "approval-a:2" },
      ]);
      expect(problems).toEqual([ambiguity]);
    });

    it.each(approvalStateCases)(
      "matches Chat submission with lookup in $state and first ack=$acknowledged",
      async (testCase) => {
        const { history } = await concurrentApprovalHistory(merged);
        const { isTrustedApprovalAck, messages } = withLookupState(
          history,
          testCase,
        );
        const chat = new Chat<UIMessage>({ messages });
        const original = structuredClone(chat.messages);
        const submit = vi.spyOn(chat, "addToolApprovalResponse");
        const projection = projectAISdkMessages(chat.messages, {
          isTrustedApprovalAck,
          streamId: chat.id,
        });
        const publish = approvalBinding(projection, "approval-a:2");
        const result = await respondToAISdkApproval(chat, publish, {
          action: "approve",
        });

        expect(projection.problems).toEqual([]);
        if (testCase.state === "approval-requested") {
          expect(submit).not.toHaveBeenCalled();
          expect(chat.messages).toEqual(original);
          expect(result).toEqual(ambiguity);
          expect(publish.ambiguity).toEqual(ambiguity);
          expect(approvalBinding(projection, "approval-a").ambiguity).toEqual(
            ambiguity,
          );
        } else {
          expect(submit).toHaveBeenCalledExactlyOnceWith({
            approved: true,
            id: "approval-a",
          });
          expect(result).toBeUndefined();
          expect(publish.ambiguity).toBeUndefined();
          expect(chat.messages).toEqual(
            original.map((message) => ({
              ...message,
              parts: message.parts.map((part) =>
                part.type === "tool-publish"
                  ? {
                      ...part,
                      approval: {
                        ...part.approval,
                        approved: true,
                        reason: undefined,
                      },
                      state: "approval-responded",
                    }
                  : part,
              ),
            })),
          );
        }
      },
    );
  });

  it("refuses an approval when live Chat has a second request absent from the rendered snapshot", async () => {
    const { history } = await concurrentApprovalHistory(false);
    const [lookup, publish] = history;
    if (!lookup || !publish) throw new Error("Missing tool requests.");

    const chat = new Chat<UIMessage>({ messages: [lookup] });
    const renderedMessages = chat.messages;
    const projection = projectAISdkMessages(renderedMessages, {
      streamId: chat.id,
    });
    const binding = approvalBinding(projection, "approval-a");
    expect(binding.ambiguity).toBeUndefined();

    chat.messages = [{ ...lookup, parts: [...lookup.parts, ...publish.parts] }];
    const original = structuredClone(chat.messages);
    const submit = vi.spyOn(chat, "addToolApprovalResponse");

    const result = await respondToAISdkApproval(chat, binding, {
      action: "approve",
    });

    expect(result).toMatchObject({
      code: "ambiguous-approval-id",
      toolNames: ["lookup", "publish"],
    });
    expect(submit).not.toHaveBeenCalled();
    expect(chat.messages).toStrictEqual(original);
  });

  it("refuses a stale binding when only a different tool matches in Chat", async () => {
    const { history } = await concurrentApprovalHistory(false);
    const chat = new Chat<UIMessage>({ messages: history });
    const projection = projectAISdkMessages(chat.messages, {
      streamId: chat.id,
    });
    const binding = approvalBinding(projection, "approval-a:2");
    chat.messages = chat.messages.slice(0, 1);
    const original = structuredClone(chat.messages);
    const submit = vi.spyOn(chat, "addToolApprovalResponse");

    const result = await respondToAISdkApproval(chat, binding, {
      action: "approve",
    });

    expect(result).toMatchObject({
      code: "ambiguous-approval-id",
      toolNames: ["lookup"],
    });
    expect(submit).not.toHaveBeenCalled();
    expect(chat.messages).toStrictEqual(original);
  });

  it("projects real SDK message parts", async () => {
    const message = await sdkMessage(firstTurn);
    const { problems, snapshot } = projectAISdkMessages([message], {
      streamId: "chat",
    });

    expect(problems).toEqual([]);
    expect(snapshot.messages[0]?.parts).toMatchObject([
      { kind: "text", partId: "m:text:0", streaming: false, text: "Hello" },
      {
        kind: "reasoning",
        partId: "m:reasoning:0",
        streaming: false,
        text: "Context",
      },
      { kind: "source", partId: "src", url: "https://example.com/notes" },
      { input: "ask me", kind: "tool", name: "lookup" },
      {
        input: {},
        kind: "tool",
        name: "search",
        result: { output: ["one"], status: "preliminary" },
      },
    ]);
    expect(snapshot.interrupts).toEqual([
      {
        actions: ["approve", "deny"],
        callId: "static",
        id: "approval",
        prompt: "Approve lookup?",
      },
    ]);
  });

  it("projects a reused assistant ID with denied and final tool output", async () => {
    const initial = await sdkMessage(firstTurn);
    const continuation = await sdkMessage(
      [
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
      ],
      initial,
    );
    const { problems, snapshot } = projectAISdkMessages([continuation], {
      streamId: "chat",
    });
    expect(problems).toEqual([]);
    expect(snapshot.messages).toHaveLength(1);
    expect(snapshot.messages[0]?.parts[0]).toMatchObject({
      partId: "m:text:0",
      text: "Hello",
    });
    expect(snapshot.messages[0]?.parts.slice(3)).toMatchObject([
      { result: { status: "denied" } },
      { result: { output: ["one", "two"], status: "complete" } },
      { partId: "m:text:1", text: " again" },
    ]);
    expect(snapshot.interrupts[0]?.decision).toBeUndefined();
  });

  it("keeps a local approval pending until host acknowledgement", async () => {
    const chat = new Chat<UIMessage>({
      messages: [await sdkMessage(firstTurn)],
    });
    const addToolApprovalResponse = vi.spyOn(chat, "addToolApprovalResponse");
    const options = { streamId: chat.id };
    const projection = projectAISdkMessages(chat.messages, options);
    await respondToAISdkApproval(
      chat,
      approvalBinding(projection, "approval"),
      {
        action: "approve",
        reason: "Looks good",
      },
    );
    expect(addToolApprovalResponse).toHaveBeenCalledWith({
      approved: true,
      id: "approval",
      reason: "Looks good",
    });
    const [message] = chat.messages;
    if (!message) throw new Error("Missing assistant response.");
    expect(
      projectAISdkMessages(chat.messages, options).snapshot.interrupts[0]
        ?.decision,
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

  it("processes duplicate trusted acknowledgements once after reload", async () => {
    const message = await sdkMessage(firstTurn);
    const ack = {
      data: { approved: false, id: "approval", reason: "Skip" },
      type: "data-agent-approval-ack",
    } as const;
    const options = {
      isTrustedApprovalAck: (messageId: string) => messageId === message.id,
      streamId: "chat",
    };
    const single = projectAISdkMessages(
      [{ ...message, parts: [...message.parts, ack] }],
      options,
    );
    const persisted: UIMessage[] = JSON.parse(
      JSON.stringify([{ ...message, parts: [...message.parts, ack, ack] }]),
    );

    expect(single.problems).toEqual([]);
    expect(single.snapshot.interrupts[0]?.decision).toEqual({
      action: "deny",
      reason: "Skip",
    });
    expect(projectAISdkMessages(persisted, options)).toEqual(single);
  });

  it.each([{ sourceFirst: true }, { sourceFirst: false }])(
    "keeps tool IDs independent of content IDs across continuation ($sourceFirst)",
    async ({ sourceFirst }) => {
      const id = "m:text:0";
      const next = "m:text:1";
      const source = { ...sourceA, sourceId: id };
      const nextSource = { ...sourceB, sourceId: next };
      const initial = await sdkMessage([
        { messageId: "m", type: "start" },
        ...(sourceFirst ? [source] : []),
        { id, type: "text-start" },
        { id, type: "reasoning-start" },
        ...(sourceFirst ? [] : [source]),
        toolInput(id, "first"),
        { delta: "First", id, type: "text-delta" },
        { delta: "Context", id, type: "reasoning-delta" },
        { id, type: "text-end" },
        { id, type: "reasoning-end" },
        { output: "Done", toolCallId: id, type: "tool-output-available" },
        { type: "finish" },
      ]);
      const combined = await sdkMessage(
        [
          { messageId: "m", type: "start" },
          { type: "start-step" },
          source,
          { id: next, type: "text-start" },
          { delta: "Second", id: next, type: "text-delta" },
          { id: next, type: "text-end" },
          { id, type: "reasoning-start" },
          { delta: "More", id, type: "reasoning-delta" },
          { id, type: "reasoning-end" },
          nextSource,
          toolInput(id, "second"),
          requestApproval(id),
          { type: "finish" },
        ],
        initial,
      );
      const { problems, snapshot } = projectAISdkMessages([combined], {
        streamId: "chat",
      });

      expect(problems).toEqual([]);
      expect(historyPartIds(snapshot)).toEqual([
        [
          ...(sourceFirst
            ? [id, `${id}:2`, "m:reasoning:0"]
            : [id, "m:reasoning:0", `${id}:2`]),
          id,
          next,
          "m:reasoning:1",
          `${next}:2`,
          `${id}:2`,
        ],
      ]);
      expect(sourceParts(snapshot)).toEqual([
        {
          kind: "source",
          partId: sourceFirst ? id : `${id}:2`,
          url: source.url,
        },
        { kind: "source", partId: `${next}:2`, url: nextSource.url },
      ]);
      expectPendingApproval(snapshot, `${id}:2`);
    },
  );

  it("keeps tool call IDs unique across messages", async () => {
    const first = await sdkMessage([
      { messageId: "first", type: "start" },
      sourceA,
      toolInput("a", "first"),
      { output: "Done", toolCallId: "a", type: "tool-output-available" },
      { type: "finish" },
    ]);
    const second = await sdkMessage([
      { messageId: "second", type: "start" },
      toolInput("a", "second"),
      requestApproval("a"),
      sourceB,
      { type: "finish" },
    ]);
    const { problems, snapshot } = projectAISdkMessages([first, second], {
      streamId: "chat",
    });
    expect(problems).toEqual([]);
    expect(historyPartIds(snapshot)).toEqual([
      ["a", "a"],
      ["a:2", "a"],
    ]);
    expectPendingApproval(snapshot, "a:2");
  });

  it("keeps source bindings and conflicts stable after reloading SDK messages", async () => {
    const id = "m:text:0";
    const source = { ...sourceA, sourceId: id };
    const conflict = { ...sourceB, sourceId: id };
    const distinct = { ...sourceB, sourceId: `${id}:2` };
    const message = await sdkMessage([
      { messageId: "m", type: "start" },
      { id: "text", type: "text-start" },
      { delta: "Read more", id: "text", type: "text-delta" },
      { id: "text", type: "text-end" },
      source,
      distinct,
      source,
      conflict,
      conflict,
      { type: "finish" },
    ]);
    const options = { streamId: "chat" };
    const projection = projectAISdkMessages([message], options);
    const persisted: UIMessage[] = JSON.parse(JSON.stringify([message]));

    expect(projection.problems).toEqual([sourceConflict("m", id)]);
    expect(sourceParts(projection.snapshot)).toEqual([
      { kind: "source", partId: `${id}:2`, url: source.url },
      { kind: "source", partId: `${id}:2:2`, url: distinct.url },
    ]);
    expect(projectAISdkMessages(persisted, options)).toEqual(projection);
  });

  it("submits a denial through the real Chat and keeps it pending locally", async () => {
    const message = await sdkMessage(firstTurn);
    const chat = new Chat<UIMessage>({ messages: [message] });
    const projection = projectAISdkMessages(chat.messages, {
      streamId: chat.id,
    });
    await respondToAISdkApproval(
      chat,
      approvalBinding(projection, "approval"),
      {
        action: "deny",
        reason: "Skip",
      },
    );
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

  it("projects standalone document sources", async () => {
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
    expect(sourceParts(projection.snapshot)).toEqual([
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

  it("validates unknown data, unsupported outputs and source URLs", async () => {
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
    const sdk = await sdkMessage(chunks);
    const { problems, snapshot } = projectAISdkMessages([sdk], {
      streamId: "chat",
    });
    expect(snapshot.messages[0]?.parts).toMatchObject([
      { title: "Plain source" },
      { result: { error: { message: "Invalid query" }, status: "error" } },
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
    ]);
    expect(snapshot.messages[0]?.parts[0]).not.toHaveProperty("url");
    expect(problems).toMatchObject([{ code: "invalid-patch" }]);
  });

  it("settles a partially streamed message on error and abort", async () => {
    const message = await sdkMessage([
      { id: "t", type: "text-start" },
      { delta: "Partial", id: "t", type: "text-delta" },
    ]);
    const failed = projectAISdkMessages([message], {
      error: new Error("Network error"),
      status: "error",
      streamId: "chat",
    });
    expect(failed.snapshot).toMatchObject({
      error: { message: "Network error" },
      messages: [{ status: "error" }],
    });
    const aborted = projectAISdkMessages([message], {
      status: "aborted",
      streamId: "chat",
    });
    expect(aborted.snapshot.messages).toMatchObject([
      { parts: [{ streaming: false, text: "Partial" }], status: "aborted" },
    ]);
  });
});
