import type { AgentUiPart } from "@vllnt/ui-core/agent";

type PartKind = AgentUiPart["kind"];
type TextKind = "reasoning" | "text";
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

/** Per-message tool and content ID namespaces. */
export class PartIds {
  readonly sourceConflicts: Set<string>;
  readonly #bindings: PartIdBinding[];
  readonly #byWireId = new Map<string, PartIdBinding>();
  readonly #content = new Set<string>();
  readonly #tools = new Set<string>();
  readonly #ordinals = { reasoning: 0, text: 0 };

  constructor(
    bindings: readonly PartIdBinding[] = [],
    sourceConflicts?: readonly string[],
  ) {
    this.sourceConflicts = new Set(sourceConflicts);
    this.#bindings = [];
    bindings.forEach((binding) => {
      this.#bind(binding);
    });
  }

  #pool(kind: PartKind) {
    return kind === "tool" ? this.#tools : this.#content;
  }

  #bind(binding: PartIdBinding) {
    const [kind, wireId, coreId] = binding;
    this.#bindings.push(binding);
    this.#byWireId.set(`${kind}:${wireId}`, binding);
    this.#pool(kind).add(coreId);
    if (kind === "text" || kind === "reasoning") this.#ordinals[kind] += 1;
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

  allocate(kind: "source" | "tool", wireId: string, source?: string) {
    const key = `${kind}:${wireId}`;
    const existing = this.#byWireId.get(key)?.[2];
    if (existing !== undefined) return existing;
    return this.#reserve(kind, wireId, { preferredId: wireId, source });
  }

  allocateText(kind: TextKind, messageId: string, wireId?: string) {
    const preferredId = `${messageId}:${kind}:${String(this.#ordinals[kind])}`;
    return this.#reserve(kind, wireId ?? preferredId, { preferredId });
  }

  #reserve(
    kind: PartKind,
    wireId: string,
    { preferredId, source }: { preferredId: string; source?: string },
  ) {
    const pool = this.#pool(kind);
    let coreId = preferredId;
    // eslint-disable-next-line functional/no-loop-statements -- Probe without growing the call stack.
    for (let suffix = 2; pool.has(coreId); suffix += 1) {
      coreId = `${preferredId}:${String(suffix)}`;
    }
    this.#bind(
      source === undefined
        ? [kind, wireId, coreId]
        : [kind, wireId, coreId, source],
    );
    return coreId;
  }

  // A rejected core event batch also rolls back its reserved IDs.
  rollback(size: number) {
    this.#bindings.splice(size).forEach(([kind, wireId, coreId]) => {
      const key = `${kind}:${wireId}`;
      this.#byWireId.delete(key);
      this.#pool(kind).delete(coreId);
      if (kind === "text" || kind === "reasoning") {
        this.#ordinals[kind] -= 1;
        // A continuation may reuse the wire ID of an ended part.
        const previous = [...this.#bindings]
          .reverse()
          .find(
            ([boundKind, boundWireId]) =>
              boundKind === kind && boundWireId === wireId,
          );
        if (previous) this.#byWireId.set(key, previous);
      }
    });
  }
}
