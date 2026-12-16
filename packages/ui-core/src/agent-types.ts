import type { Json } from "./json-patch";

export type MessageRef = { messageId: string };
export type PartRef = MessageRef & { partId: string };
export type CallRef = { callId: string };

export type Decision =
  | { action: "approve" | "cancel" | "deny"; reason?: string }
  | { action: "edit"; input: Json }
  | { action: "retry" };

export type AgentUiProblem = {
  readonly code?: string;
  readonly message: string;
};

/** The `code` of the error `reduceAgentUiEvent` returns when it rejects an event. */
export type AgentUiFoldErrorCode =
  | "invalid-patch"
  | "invalid-sequence"
  | "invalid-transition"
  | "sequence-gap"
  | "stream-mismatch"
  | "unsupported-event"
  | "unsupported-version";
