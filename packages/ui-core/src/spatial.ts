/** The four actions an input can ask a component to run. */
export const inputIntents = [
  "activate",
  "dismiss",
  "next",
  "previous",
] as const;
export type InputIntentName = (typeof inputIntents)[number];
export type IntentSource = "agent" | "gesture" | "voice";

export type InputIntent = {
  readonly intent: InputIntentName;
  readonly source: IntentSource;
  /** Visible label of the item to act on (WCAG 2.5.3). Absent: the active item. */
  readonly target?: string;
};

/** The keys that run the same action as each intent. Docs and parity tests read this table. */
export const intentKeys = {
  activate: ["Enter", " "],
  dismiss: ["Escape"],
  next: ["ArrowDown", "ArrowRight"],
  previous: ["ArrowUp", "ArrowLeft"],
} as const satisfies Readonly<Record<InputIntentName, readonly string[]>>;

export type IntentProvider = {
  /** Start emitting. Returns stop. Calling stop twice is safe. */
  readonly start: (emit: (intent: InputIntent) => void) => () => void;
};

/**
 * A provider you drive by hand, for tests, demos and agents.
 * @returns A provider whose `send` emits to every listener you start.
 * @example
 * const provider = createManualIntentProvider();
 * const stop = provider.start((intent) => console.log(intent));
 * provider.send({ intent: "next", source: "agent" });
 * stop();
 */
export function createManualIntentProvider(): IntentProvider & {
  readonly send: (intent: InputIntent) => void;
} {
  const listeners = new Set<(intent: InputIntent) => void>();
  return {
    send: (intent) => {
      [...listeners].forEach((listener) => {
        listener(intent);
      });
    },
    start: (emit) => {
      const listener = (intent: InputIntent): void => {
        emit(intent);
      };
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type GestureKind = "grab" | "pinch" | "swipe";
type SwipeDirection = "down" | "left" | "right" | "up";

export type GestureEvent = {
  /** Set on a swipe. */
  readonly direction?: SwipeDirection;
  readonly kind: GestureKind;
  readonly phase: "cancel" | "end" | "start" | "update";
  readonly target?: string;
};

export type GestureMap = {
  readonly grab: InputIntentName;
  readonly pinch: InputIntentName;
  readonly swipe: Readonly<Record<SwipeDirection, InputIntentName>>;
};

/** Grab dismisses, pinch activates, right and down go next, left and up go previous. */
export const defaultGestureMap = {
  grab: "dismiss",
  pinch: "activate",
  swipe: { down: "next", left: "previous", right: "next", up: "previous" },
} as const satisfies GestureMap;

function gestureIntent(
  event: GestureEvent,
  map: GestureMap,
): InputIntentName | undefined {
  const { direction, kind } = event;
  if (kind === "swipe") {
    return direction !== undefined && Object.hasOwn(map.swipe, direction)
      ? map.swipe[direction]
      : undefined;
  }
  return kind === "grab" || kind === "pinch" ? map[kind] : undefined;
}

/**
 * Turn a gesture into an intent. A release (`phase: "end"`) counts. A hand
 * that starts, moves or cancels never acts. Unknown kinds and directions give
 * no intent.
 * @param event - The gesture from the hand tracker.
 * @param map - Which intent each gesture raises. Defaults to `defaultGestureMap`.
 * @returns The intent, or `undefined`.
 */
export function gestureToIntent(
  event: GestureEvent,
  map: GestureMap = defaultGestureMap,
): InputIntent | undefined {
  if (event.phase !== "end") return undefined;
  const intent = gestureIntent(event, map);
  if (intent === undefined) return undefined;
  return event.target === undefined
    ? { intent, source: "gesture" }
    : { intent, source: "gesture", target: event.target };
}

export type VoiceVocabulary = Readonly<
  Record<InputIntentName, readonly string[]>
>;

/** English. Apps pass their own for other languages. */
export const defaultVoiceVocabulary = {
  activate: ["activate", "choose", "select"],
  dismiss: ["cancel", "close", "dismiss"],
  next: ["next"],
  previous: ["previous"],
} as const satisfies VoiceVocabulary;

function words(text: string): string {
  return (
    text
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu) ?? []
  ).join(" ");
}

function hear(
  intent: InputIntentName,
  heard: string,
  phrase: string,
): InputIntent | undefined {
  const spoken = words(phrase);
  if (spoken === "") return undefined;
  if (heard === spoken) return { intent, source: "voice" };
  const prefix = `${spoken} `;
  return intent === "activate" && heard.startsWith(prefix)
    ? { intent, source: "voice", target: heard.slice(prefix.length) }
    : undefined;
}

/**
 * Match a whole utterance after lowercasing and dropping punctuation.
 * "next" gives next. "select Copy" gives activate with target "copy".
 * Anything else gives `undefined`: it fails closed and never guesses.
 * A phrase that reads as two intents (or two targets) gives `undefined` too.
 * @param transcript - What the speech engine heard.
 * @param vocabulary - The phrases for each intent. Defaults to English.
 * @returns The intent, or `undefined`.
 */
export function matchVoiceIntent(
  transcript: string,
  vocabulary: VoiceVocabulary = defaultVoiceVocabulary,
): InputIntent | undefined {
  const heard = words(transcript);
  const matches = inputIntents.flatMap((intent) =>
    vocabulary[intent].flatMap((phrase) => hear(intent, heard, phrase) ?? []),
  );
  const [first] = matches;
  return first !== undefined &&
    matches.every(
      (match) => match.intent === first.intent && match.target === first.target,
    )
    ? first
    : undefined;
}

/** Most items one ring holds. Past this, split into rings or a list. */
export const MAX_ITEMS_PER_RING = 8;

function ringStep(count: number, sweep: number, spacing: number): number {
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    sweep === 0 ||
    !(Math.abs(sweep) <= 360) ||
    !Number.isFinite(spacing) ||
    spacing < 0
  ) {
    throw new RangeError("Ring input out of range.");
  }
  return sweep / count;
}

/**
 * Where each item of a ring sits. Item `i` is at `startAngle + i * sweep / count`.
 * @param input.count - Number of items.
 * @param input.startAngle - Degrees, 0 is the top, clockwise. Default 0.
 * @param input.sweep - Degrees shared by the items, -360 to 360. Default 360.
 * @returns One angle in degrees per item.
 */
export function polarAngles(input: {
  count: number;
  startAngle?: number;
  sweep?: number;
}): readonly number[] {
  const { count, startAngle = 0, sweep = 360 } = input;
  const step = ringStep(count, sweep, 0);
  return Array.from({ length: count }, (_, index) => startAngle + index * step);
}

/**
 * The smallest radius at which neighbours are `targetMin + gap` apart.
 * Same unit as `targetMin`. 0 when there is fewer than 2 items.
 * @param input.count - Number of items.
 * @param input.targetMin - Smallest size of one item.
 * @param input.gap - Space kept between neighbours. Default 0.
 * @param input.sweep - Same as `polarAngles`. Default 360.
 * @returns The radius.
 */
export function polarRadius(input: {
  count: number;
  gap?: number;
  sweep?: number;
  targetMin: number;
}): number {
  const { count, gap = 0, sweep = 360, targetMin } = input;
  const spacing = targetMin + gap;
  const step = ringStep(count, sweep, spacing);
  return count < 2
    ? 0
    : spacing / (2 * Math.sin((Math.abs(step) * Math.PI) / 360));
}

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

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isList(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isTriple(value: unknown): boolean {
  return isList(value) && value.length === 3 && value.every(Number.isFinite);
}

function oneOf(options: readonly string[]): (value: unknown) => boolean {
  return (value) => typeof value === "string" && options.includes(value);
}

function optional(value: unknown, valid: (value: unknown) => boolean): boolean {
  return value === undefined || valid(value);
}

type Check = readonly [field: string, valid: boolean, expected: string];

function report(path: string, checks: readonly Check[]): string[] {
  return checks
    .filter(([, valid]) => !valid)
    .map(([field, , expected]) => `${path}.${field}: expected ${expected}`);
}

function placementChecks(place: Readonly<Record<string, unknown>>): Check[] {
  return [
    ["position", isTriple(place.position), "[x, y, z]"],
    ["rotation", optional(place.rotation, isTriple), "[x, y, z]"],
    ["anchor", optional(place.anchor, oneOf(sceneAnchors)), "camera or world"],
    [
      "billboard",
      optional(place.billboard, (flag) => typeof flag === "boolean"),
      "true or false",
    ],
    [
      "depth",
      optional(place.depth, oneOf(Object.keys(depthSteps))),
      "z-0 to z-4",
    ],
  ];
}

function nodeProblems(node: unknown, path: string, unique: boolean): string[] {
  if (!isRecord(node)) return [`${path}: expected object`];
  const { id, intents, kind, label, placement } = node;
  const place = isRecord(placement) ? placement : {};
  return [
    ...report(path, [
      ["id", isText(id) && unique, "unique text"],
      ["kind", oneOf(sceneKinds)(kind), "hud, label or panel"],
      ["label", isText(label), "text"],
      [
        "intents",
        optional(
          intents,
          (list) => isList(list) && list.every(oneOf(inputIntents)),
        ),
        "intent names",
      ],
    ]),
    ...report(`${path}.placement`, placementChecks(place)),
  ];
}

/**
 * Check a value that should be a `SceneSpec`, such as `snapshot.state` after
 * agent events fold. The result lists each problem as a path and what it
 * expects. A missing or wrong `placement` shows as `placement.position`.
 * @param value - Anything.
 * @returns The problems. Empty when the value is a valid scene.
 */
export function validateSceneSpec(value: unknown): readonly string[] {
  if (!isRecord(value)) return ["scene: expected object"];
  const { nodes, version } = value;
  const versionProblems = version === 1 ? [] : ["version: expected 1"];
  if (!isList(nodes)) return [...versionProblems, "nodes: expected list"];
  const ids = nodes.map((node) => (isRecord(node) ? node.id : undefined));
  return [
    ...versionProblems,
    ...nodes.flatMap((node, index) =>
      nodeProblems(
        node,
        `nodes[${String(index)}]`,
        ids.indexOf(ids[index]) === index,
      ),
    ),
  ];
}
