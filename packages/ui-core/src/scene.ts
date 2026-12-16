import { type InputIntentName, inputIntents } from "./intents";
import { received, shortened } from "./received";

export type { InputIntentName } from "./intents";

const depthSteps = {
  "z-0": 0,
  "z-1": 2,
  "z-2": 8,
  "z-3": 16,
  "z-4": 32,
} as const;
const sceneKinds = ["hud", "label", "panel"] as const;
const sceneAnchors = ["camera", "world"] as const;

export type SceneDepth = keyof typeof depthSteps;

export type ScenePlacement = {
  /** Default `"world"`. */
  readonly anchor?: (typeof sceneAnchors)[number];
  readonly billboard?: boolean;
  /** A role from the depth tokens. */
  readonly depth?: SceneDepth;
  /** Metres. */
  readonly position: readonly [x: number, y: number, z: number];
  /** Radians. */
  readonly rotation?: readonly [x: number, y: number, z: number];
};

export type SceneNode = {
  readonly id: string;
  readonly intents?: readonly InputIntentName[];
  readonly kind: (typeof sceneKinds)[number];
  /** Becomes the accessible name. */
  readonly label: string;
  readonly placement: ScenePlacement;
};

export type SceneSpec = {
  readonly nodes: readonly SceneNode[];
  readonly version: 1;
};

/**
 * Metres to push a layer toward the viewer. The pixel steps are the
 * `depth.*.offset` design tokens (0, 2, 8, 16, 32).
 * @param depth - The layer.
 * @param metresPerPx - Scale. Default 0.001, so 1000 px is a metre.
 * @returns Metres.
 */
export function depthOffset(depth: SceneDepth, metresPerPx = 0.001): number {
  return depthSteps[depth] * metresPerPx;
}

/**
 * Order items back to front by depth. An item with no depth counts as `z-0`.
 * Items at one depth keep their order.
 * @param items - Anything with a placement.
 * @returns A new list.
 */
export function sortByDepth<T extends { readonly placement: ScenePlacement }>(
  items: readonly T[],
): readonly T[] {
  const rank = (item: T): number => depthSteps[item.placement.depth ?? "z-0"];
  return [...items].sort((a, b) => rank(a) - rank(b));
}

type Rule = readonly [
  valid: (value: unknown) => boolean,
  expected: string,
  required?: boolean,
];
type Table = {
  readonly owner: string;
  readonly rules: Readonly<Record<string, Rule>>;
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isList(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}

/** A field the object holds itself. A field on its prototype counts as missing. */
function own(value: Readonly<Record<string, unknown>>, name: string): unknown {
  return Object.prototype.hasOwnProperty.call(value, name)
    ? value[name]
    : undefined;
}

function isText(value: unknown): boolean {
  return typeof value === "string" && value.trim() !== "";
}

function isTriple(value: unknown): boolean {
  return (
    isList(value) && value.length === 3 && [...value].every(Number.isFinite)
  );
}

function oneOf(names: readonly string[]): (value: unknown) => boolean {
  return (value) => typeof value === "string" && names.includes(value);
}

const triple = "[x, y, z], three finite numbers";

function choice(names: readonly string[], required = false): Rule {
  return [oneOf(names), `one of ${names.join(", ")}`, required];
}

function isIntents(value: unknown): boolean {
  return (
    isList(value) &&
    [...value].every(oneOf(inputIntents)) &&
    new Set(value).size === value.length
  );
}

const sceneTable: Table = {
  owner: "scene",
  rules: {
    nodes: [isList, "a list of nodes", true],
    version: [(value) => value === 1, "1", true],
  },
};

const placementTable: Table = {
  owner: "placement",
  rules: {
    anchor: choice(sceneAnchors),
    billboard: [(value) => typeof value === "boolean", "true or false"],
    depth: choice(Object.keys(depthSteps)),
    position: [isTriple, triple, true],
    rotation: [isTriple, triple],
  },
};

const nodeTable = (unique: boolean): Table => ({
  owner: "node",
  rules: {
    id: [
      (value) => unique && isText(value),
      "text that is not blank and that no earlier node uses",
      true,
    ],
    intents: [
      isIntents,
      `a list of unique names from ${inputIntents.join(", ")}`,
    ],
    kind: choice(sceneKinds, true),
    label: [
      isText,
      "text that is not blank (it becomes the accessible name)",
      true,
    ],
    placement: [isRecord, "an object with a position", true],
  },
});

const fieldPath = (path: string, name: string): string =>
  path === "" ? shortened(name) : `${path}.${shortened(name)}`;

function problems(value: unknown, path: string, table: Table): string[] {
  const entries = Object.entries(table.rules);
  const names = entries.map(([name]) => name);
  if (!isRecord(value)) {
    const required = entries
      .filter(([, rule]) => rule[2] === true)
      .map(([name]) => name);
    return [
      `${path === "" ? table.owner : path} is ${received(value)}; use an object with ${required.join(", ")}.`,
    ];
  }
  return [
    ...entries.flatMap(([name, [valid, expected, required]]) => {
      const field = own(value, name);
      const wrong = field === undefined ? required === true : !valid(field);
      return wrong
        ? [`${fieldPath(path, name)} is ${received(field)}; use ${expected}.`]
        : [];
    }),
    ...Object.keys(value)
      .filter((key) => !names.includes(key))
      .map(
        (key) =>
          `${fieldPath(path, key)} is not a ${table.owner} field; remove it, or use one of ${names.join(", ")}.`,
      ),
  ];
}

function nodeProblems(node: unknown, index: number, unique: boolean): string[] {
  const path = `nodes[${String(index)}]`;
  const placement = isRecord(node) ? own(node, "placement") : undefined;
  return [
    ...problems(node, path, nodeTable(unique)),
    ...(isRecord(placement)
      ? problems(placement, `${path}.placement`, placementTable)
      : []),
  ];
}

/**
 * Check a value that should be a `SceneSpec`, such as `snapshot.state` after
 * agent events fold. The result lists each problem as one sentence that names
 * the path, the value received and what to use instead: a missing or wrong
 * field, a key the object does not have, a repeated id or a repeated intent.
 * @param value - Anything.
 * @returns The problems. Empty when the value is a valid scene.
 */
export function validateSceneSpec(value: unknown): readonly string[] {
  const list = isRecord(value) ? own(value, "nodes") : undefined;
  const nodes = isList(list) ? [...list] : [];
  const ids = nodes.map((node) =>
    isRecord(node) ? own(node, "id") : undefined,
  );
  const first = new Map(
    ids.map((id, index): [unknown, number] => [id, index]).reverse(),
  );
  return [
    ...problems(value, "", sceneTable),
    ...nodes.flatMap((node, index) =>
      nodeProblems(node, index, first.get(ids[index]) === index),
    ),
  ];
}
