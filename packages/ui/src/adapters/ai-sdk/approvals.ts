import type { AgentUiSnapshot } from "@vllnt/ui-core/agent";

import { availableId } from "./part-ids";

type AmbiguousApproval = {
  readonly code: "ambiguous-approval-id";
  readonly message: string;
  readonly toolNames: readonly string[];
};

export type AISdkApproval = {
  readonly ambiguity?: AmbiguousApproval;
  readonly sdkId: string;
  readonly toolName: string;
};

type ApprovalGroup = { count: number; latestId: string };

export class ApprovalBindings {
  readonly #groups = new Map<string, ApprovalGroup>();
  readonly #bindings = new Map<string, AISdkApproval>();

  allocate(sdkId: string) {
    return availableId(sdkId, this.#bindings);
  }

  bind(interruptId: string, approval: AISdkApproval) {
    const { sdkId } = approval;
    this.#bindings.set(interruptId, approval);
    const count = (this.#groups.get(sdkId)?.count ?? 0) + 1;
    this.#groups.set(sdkId, { count, latestId: interruptId });
  }

  resolveAcknowledgement(sdkId: string, snapshot: AgentUiSnapshot) {
    const group = this.#groups.get(sdkId);
    if (!group) return;
    return this.#ambiguity(sdkId, group, snapshot)?.problem ?? group.latestId;
  }

  project(snapshot: AgentUiSnapshot): ReadonlyMap<string, AISdkApproval> {
    this.#groups.forEach((group, sdkId) => {
      const ambiguity = this.#ambiguity(sdkId, group, snapshot);
      ambiguity?.pending.forEach(({ approval, id }) => {
        this.#bindings.set(id, { ...approval, ambiguity: ambiguity.problem });
      });
    });
    return this.#bindings;
  }

  #ambiguity(sdkId: string, group: ApprovalGroup, snapshot: AgentUiSnapshot) {
    if (group.count < 2) return;
    const pending = snapshot.interrupts.flatMap(({ decision, id }) => {
      const approval = this.#bindings.get(id);
      return !decision && approval?.sdkId === sdkId ? [{ approval, id }] : [];
    });
    if (pending.length < 2) return;
    const toolNames = pending.map(({ approval }) => approval.toolName);
    const problem: AmbiguousApproval = {
      code: "ambiguous-approval-id",
      message: `AI SDK approval "${sdkId}" is shared by pending tools ${toolNames.join(", ")}.`,
      toolNames,
    };
    return { pending, problem };
  }
}
