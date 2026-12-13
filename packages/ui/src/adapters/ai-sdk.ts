import type { UseChatHelpers } from "@ai-sdk/react";
import type { UIMessage } from "ai";

import type { AISdkApproval } from "./ai-sdk/approvals";

export {
  type AISdkProjectionOptions,
  projectAISdkMessages,
} from "./ai-sdk/project-messages";

/** Submit a projected approval, or return its ambiguity without calling the SDK. */
export async function respondToAISdkApproval<TMessage extends UIMessage>(
  chat: Pick<UseChatHelpers<TMessage>, "addToolApprovalResponse">,
  approval: AISdkApproval,
  decision: { action: "approve" | "deny"; reason?: string },
) {
  if (approval.ambiguity) return approval.ambiguity;
  return chat.addToolApprovalResponse({
    approved: decision.action === "approve",
    id: approval.sdkId,
    ...(decision.reason === undefined ? {} : { reason: decision.reason }),
  });
}
