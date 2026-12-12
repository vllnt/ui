import type { AgentUiPart } from "@vllnt/ui-core/agent";

type PartKind = AgentUiPart["kind"];
export type PartIdBinding = readonly [
  kind: PartKind,
  wireId: string,
  coreId: string,
];

/** The ID namespace shared by every part in one message. */
export class PartIds {
  readonly #bindings: PartIdBinding[];
  readonly #coreIds = new Map<string, string>();
  readonly #used = new Set<string>();

  constructor(bindings: readonly PartIdBinding[] = []) {
    this.#bindings = [...bindings];
    bindings.forEach(([kind, wireId, coreId]) => {
      this.#coreIds.set(`${kind}:${wireId}`, coreId);
      this.#used.add(coreId);
    });
  }

  static fromParts(parts: readonly AgentUiPart[]) {
    return new PartIds(
      parts.map((part) => {
        const id = part.kind === "tool" ? part.callId : part.partId;
        return [part.kind, id, id];
      }),
    );
  }

  get size() {
    return this.#bindings.length;
  }

  checkpoint() {
    return [...this.#bindings];
  }

  get(kind: PartKind, wireId: string) {
    return this.#coreIds.get(`${kind}:${wireId}`);
  }

  allocate(kind: PartKind, wireId: string) {
    const key = `${kind}:${wireId}`;
    const existing = this.#coreIds.get(key);
    if (existing !== undefined) return existing;
    let coreId = wireId;
    // eslint-disable-next-line functional/no-loop-statements -- Probe without growing the call stack.
    for (let suffix = 2; this.#used.has(coreId); suffix += 1) {
      coreId = `${wireId}:${String(suffix)}`;
    }
    this.#bindings.push([kind, wireId, coreId]);
    this.#coreIds.set(key, coreId);
    this.#used.add(coreId);
    return coreId;
  }

  // A rejected core event batch also rolls back its reserved IDs.
  rollback(size: number) {
    this.#bindings.splice(size).forEach(([kind, wireId, coreId]) => {
      this.#coreIds.delete(`${kind}:${wireId}`);
      this.#used.delete(coreId);
    });
  }
}
