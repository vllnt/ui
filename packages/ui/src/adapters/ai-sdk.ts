import type { UseChatHelpers } from "@ai-sdk/react";
import type { UIMessage } from "ai";

export {
  type AISdkProjectionOptions,
  projectAISdkMessages,
} from "./ai-sdk/project-messages";

/** Submit a decision with the SDK approval ID. The host owns acknowledgement. */
export function respondToAISdkApproval<TMessage extends UIMessage>(
  chat: Pick<UseChatHelpers<TMessage>, "addToolApprovalResponse">,
  sdkApprovalId: string,
  decision: { action: "approve" | "deny"; reason?: string },
) {
  return chat.addToolApprovalResponse({
    approved: decision.action === "approve",
    id: sdkApprovalId,
    ...(decision.reason === undefined ? {} : { reason: decision.reason }),
  });
}
