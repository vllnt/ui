import type { Chat } from "@ai-sdk/react";
import type { UIMessage } from "ai";

import {
  type AISdkApproval,
  approvalSubmissionProblem,
} from "./ai-sdk/approvals";

export {
  type AISdkProjectionOptions,
  projectAISdkMessages,
} from "./ai-sdk/project-messages";

/** Check the live chat before submitting a projected approval. */
export async function respondToAISdkApproval<TMessage extends UIMessage>(
  chat: Chat<TMessage>,
  approval: AISdkApproval,
  decision: { action: "approve" | "deny"; reason?: string },
) {
  const problem = approvalSubmissionProblem(chat.messages, approval);
  if (problem) return problem;
  return chat.addToolApprovalResponse({
    approved: decision.action === "approve",
    id: approval.sdkId,
    ...(decision.reason === undefined ? {} : { reason: decision.reason }),
  });
}
