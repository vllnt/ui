"use client";

import { Chat, useChat } from "@ai-sdk/react";
import {
  projectAISdkMessages,
  respondToAISdkApproval,
} from "@vllnt/ui/adapters/ai-sdk";
import { AIToolCallDisplay } from "@vllnt/ui/ai-tool-call-display";
import { ApprovalRequest } from "@vllnt/ui/approval-request";
import { Button } from "@vllnt/ui/button";
import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";
import { useState } from "react";
import { createRoot } from "react-dom/client";

const request: UIMessageChunk[] = [
  { messageId: "reply", type: "start" },
  { type: "start-step" },
  { input: { id: 7 }, toolCallId: "lookup", toolName: "Lookup", type: "tool-input-available" },
  { output: "Found record", toolCallId: "lookup", type: "tool-output-available" },
  { type: "finish-step" },
  { type: "start-step" },
  { dynamic: true, input: { id: 7 }, toolCallId: "lookup", toolName: "Publish record", type: "tool-input-available" },
  { approvalId: "publish-7", toolCallId: "lookup", type: "tool-approval-request" },
  { type: "finish" },
];

const transport: ChatTransport<UIMessage> = {
  async reconnectToStream() {
    return null;
  },
  async sendMessages({ messages }) {
    const part = messages.at(-1)?.parts.find(
      (item) => item.type === "dynamic-tool" && item.state === "approval-responded",
    );
    const response: UIMessageChunk[] = part?.type === "dynamic-tool" && part.state === "approval-responded"
      ? [
          { messageId: "reply", type: "start" },
          { data: part.approval, type: "data-agent-approval-ack" },
          part.approval.approved
            ? { output: "Published record", toolCallId: part.toolCallId, type: "tool-output-available" }
            : { toolCallId: part.toolCallId, type: "tool-output-denied" },
          { type: "finish" },
        ]
      : request;
    return new ReadableStream<UIMessageChunk>({
      start(controller) {
        for (const chunk of response) controller.enqueue(chunk);
        controller.close();
      },
    });
  },
};

function Fixture() {
  const [hostAck, setHostAck] = useState<unknown>();
  const [chat] = useState(
    () => new Chat({
      id: "consumer",
      onData(part) {
        if (part.type === "data-agent-approval-ack") setHostAck(part.data);
      },
      transport,
    }),
  );
  const { error, messages, sendMessage, status } = useChat({ chat });
  const [submitted, setSubmitted] = useState(false);
  const { approvals, problems, snapshot } = projectAISdkMessages(messages, {
    ...(error === undefined ? {} : { error }),
    isTrustedApprovalAck: (messageId, data) => messageId === "reply" && data === hostAck,
    status,
    streamId: chat.id,
  });
  if (problems[0]) throw new Error(problems[0].message);
  const approval = snapshot.interrupts[0];
  const binding = approval && approvals.get(approval.id);
  const decision = approval?.decision;

  async function respond(action: "approve" | "deny") {
    if (binding === undefined) throw new Error("Missing SDK approval binding.");
    const problem = await respondToAISdkApproval(chat, binding, { action });
    if (problem) throw new Error(problem.message);
    setSubmitted(true);
  }

  return (
    <main>
      <h1>Vite AI SDK consumer</h1>
      <Button onClick={() => void sendMessage({ text: "Look up record" })}>
        Start response
      </Button>
      {snapshot.messages.flatMap((message) => message.parts).map((part) =>
        part.kind === "tool" ? (
          <AIToolCallDisplay
            key={part.callId}
            status={part.result.status === "preliminary" || part.result.status === "pending" ? "running" : part.result.status}
            toolName={part.name}
            {...(part.result.status === "complete" ? { output: JSON.stringify(part.result.output) } : {})}
          />
        ) : null,
      )}
      {approval && (
        <ApprovalRequest
          action={approval.prompt}
          disabled={Boolean(binding?.ambiguity) || (submitted && !decision)}
          interruptId={approval.id}
          onApprove={() => void respond("approve")}
          onDeny={() => void respond("deny")}
          title="Publish approval"
          {...(decision ? { acknowledgement: { decision, interruptId: approval.id } } : {})}
        />
      )}
      {submitted && !decision && (
        <Button onClick={() => void sendMessage()}>Continue response</Button>
      )}
    </main>
  );
}

const root = document.querySelector("#root");
if (!root) throw new Error("Missing consumer root.");
createRoot(root).render(<Fixture />);
