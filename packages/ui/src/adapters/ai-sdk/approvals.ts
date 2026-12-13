import type { DynamicToolUIPart, ToolUIPart, UIMessage } from "ai";

import { availableId } from "./part-ids";

type AmbiguousApproval = {
  readonly code: "ambiguous-approval-id";
  readonly message: string;
  readonly toolNames: readonly string[];
};

const sdkPart = Symbol();

export type AISdkApproval = {
  readonly ambiguity?: AmbiguousApproval;
  readonly sdkId: string;
  readonly [sdkPart]: ToolPart;
  readonly toolName: string;
};

type ToolPart = DynamicToolUIPart | ToolUIPart;
type Part = UIMessage["parts"][number];
type RequestedApproval = Extract<ToolPart, { state: "approval-requested" }>;

// Match the tool discriminator, state and approval ID used by Chat.
function isApprovalRequest(
  part: Part,
  sdkId: string,
): part is RequestedApproval {
  return (
    (part.type === "dynamic-tool" || part.type.startsWith("tool-")) &&
    "state" in part &&
    part.state === "approval-requested" &&
    part.approval.id === sdkId
  );
}

export function approvalToolName(part: ToolPart) {
  return part.type === "dynamic-tool" ? part.toolName : part.type.slice(5);
}

function ambiguousApproval(
  sdkId: string,
  matches: readonly ToolPart[],
): AmbiguousApproval {
  const toolNames = matches.map(approvalToolName);
  const message =
    toolNames.length > 1
      ? `AI SDK approval "${sdkId}" is shared by pending tools ${toolNames.join(", ")}.`
      : `AI SDK approval "${sdkId}" does not match the selected pending tool.${toolNames[0] === undefined ? "" : ` Waiting tool: ${toolNames[0]}.`}`;
  return { code: "ambiguous-approval-id", message, toolNames };
}

export function approvalSubmissionProblem(
  messages: readonly UIMessage[],
  { sdkId, [sdkPart]: part }: AISdkApproval,
) {
  const matches = messages.flatMap(({ parts }) =>
    parts.filter((candidate) => isApprovalRequest(candidate, sdkId)),
  );
  return matches.length === 1 && matches[0] === part
    ? undefined
    : ambiguousApproval(sdkId, matches);
}

export class ApprovalBindings {
  readonly #bindings = new Map<string, AISdkApproval>();
  readonly #latestIds = new Map<string, string>();
  readonly #waiting = new Map<string, RequestedApproval[]>();

  allocate(part: ToolPart, sdkId: string) {
    // Record raw SDK requests even if a later core transition rejects the tool.
    if (isApprovalRequest(part, sdkId)) {
      const waiting = this.#waiting.get(sdkId) ?? [];
      waiting.push(part);
      this.#waiting.set(sdkId, waiting);
    }
    return availableId(sdkId, this.#bindings);
  }

  bind(interruptId: string, sdkId: string, part: ToolPart) {
    this.#bindings.set(interruptId, {
      sdkId,
      [sdkPart]: part,
      toolName: approvalToolName(part),
    });
    this.#latestIds.set(sdkId, interruptId);
  }

  resolveAcknowledgement(sdkId: string) {
    return this.#ambiguity(sdkId) ?? this.#latestIds.get(sdkId);
  }

  project(): ReadonlyMap<string, AISdkApproval> {
    this.#bindings.forEach((approval, id) => {
      const { sdkId, [sdkPart]: part } = approval;
      if (!isApprovalRequest(part, sdkId)) return;
      const ambiguity = this.#ambiguity(sdkId);
      if (ambiguity) this.#bindings.set(id, { ...approval, ambiguity });
    });
    return this.#bindings;
  }

  #ambiguity(sdkId: string) {
    const waiting = this.#waiting.get(sdkId);
    return waiting && waiting.length > 1
      ? ambiguousApproval(sdkId, waiting)
      : undefined;
  }
}
