import type { AgentUiPart } from "@vllnt/ui-core/agent";

type PartKind = AgentUiPart["kind"];
export type PartIdBinding = readonly [
  kind: PartKind,
  wireId: string,
  coreId: string,
  sourceKey?: string,
];

export function sourceKey({
  filename,
  mediaType,
  title,
  url,
}: {
  filename?: string;
  mediaType?: string;
  title?: string;
  url?: string;
}) {
  return JSON.stringify([url, title, filename, mediaType]);
}

/** The ID namespace shared by every part in one message. */
export class PartIds {
  readonly sourceConflicts: Set<string>;
  readonly #bindings: PartIdBinding[];
  readonly #byWireId = new Map<string, PartIdBinding>();
  readonly #used = new Set<string>();

  constructor(
    bindings: readonly PartIdBinding[] = [],
    sourceConflicts?: readonly string[],
  ) {
    this.sourceConflicts = new Set(sourceConflicts);
    this.#bindings = [...bindings];
    bindings.forEach((binding) => {
      const [kind, wireId, coreId] = binding;
      this.#byWireId.set(`${kind}:${wireId}`, binding);
      this.#used.add(coreId);
    });
  }

  static fromParts(
    parts: readonly AgentUiPart[],
    bindings?: readonly PartIdBinding[],
    sourceConflicts?: readonly string[],
  ) {
    if (bindings)
      return new PartIds(
        bindings.map((binding) => {
          const [kind, wireId, coreId, key] = binding;
          if (kind !== "source" || key !== undefined) return binding;
          // Older checkpoints store source content in the snapshot.
          const source = parts.find(
            (part) => part.kind === "source" && part.partId === coreId,
          );
          return source?.kind === "source"
            ? [kind, wireId, coreId, sourceKey(source)]
            : binding;
        }),
        sourceConflicts,
      );
    return new PartIds(
      parts.map((part) => {
        if (part.kind === "tool") return ["tool", part.callId, part.callId];
        if (part.kind === "source")
          return ["source", part.partId, part.partId, sourceKey(part)];
        return [part.kind, part.partId, part.partId];
      }),
      sourceConflicts,
    );
  }

  get size() {
    return this.#bindings.length;
  }

  checkpoint() {
    return [...this.#bindings];
  }

  get(kind: PartKind, wireId: string) {
    return this.#byWireId.get(`${kind}:${wireId}`)?.[2];
  }

  sourceKey(wireId: string) {
    return this.#byWireId.get(`source:${wireId}`)?.[3];
  }

  allocate(kind: PartKind, wireId: string, source?: string) {
    const key = `${kind}:${wireId}`;
    const existing = this.#byWireId.get(key)?.[2];
    if (existing !== undefined) return existing;
    let coreId = wireId;
    // eslint-disable-next-line functional/no-loop-statements -- Probe without growing the call stack.
    for (let suffix = 2; this.#used.has(coreId); suffix += 1) {
      coreId = `${wireId}:${String(suffix)}`;
    }
    const binding: PartIdBinding =
      source === undefined
        ? [kind, wireId, coreId]
        : [kind, wireId, coreId, source];
    this.#bindings.push(binding);
    this.#byWireId.set(key, binding);
    this.#used.add(coreId);
    return coreId;
  }

  // A rejected core event batch also rolls back its reserved IDs.
  rollback(size: number) {
    this.#bindings.splice(size).forEach(([kind, wireId, coreId]) => {
      this.#byWireId.delete(`${kind}:${wireId}`);
      this.#used.delete(coreId);
    });
  }
}
