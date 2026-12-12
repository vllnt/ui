import type { UseChatHelpers } from "@ai-sdk/react";
import type { UIMessage } from "ai";

export {
  type AISdkChunkCheckpoint,
  type AISdkChunkResult,
  createAISdkChunkNormalizer,
} from "./ai-sdk/normalize-chunks";
export {
  type AISdkProjectionOptions,
  projectAISdkMessages,
} from "./ai-sdk/project-messages";

/** Submit an SDK approval decision. The host transport owns acknowledgement. */
export function respondToAISdkApproval<TMessage extends UIMessage>(
  chat: Pick<UseChatHelpers<TMessage>, "addToolApprovalResponse">,
  id: string,
  decision: { action: "approve" | "deny"; reason?: string },
) {
  return chat.addToolApprovalResponse({
    approved: decision.action === "approve",
    id,
    ...(decision.reason === undefined ? {} : { reason: decision.reason }),
  });
}
