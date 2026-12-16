import type { AgentUiEventV1 } from "@vllnt/ui-core/agent";

export type Resume = Extract<AgentUiEventV1, { type: "resume" }>;
export type ResumeRequest = Pick<Resume, "decision" | "interruptId" | "type">;

export function acknowledgeApproval(request: ResumeRequest): Resume {
  return { ...request, seq: 1, streamId: "export", version: 1 };
}
