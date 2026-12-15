import { type InputIntentName, inputIntents } from "./intents";
import { received } from "./received";

export { type InputIntentName, inputIntents } from "./intents";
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

function pickIntent(
  { direction, kind }: GestureEvent,
  map: GestureMap,
): unknown {
  if (kind !== "swipe") return map[kind];
  return direction === undefined ? undefined : map.swipe[direction];
}

function gestureIntent(
  event: GestureEvent,
  map: GestureMap,
): InputIntentName | undefined {
  const picked = pickIntent(event, map);
  return inputIntents.find((name) => name === picked);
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

const UNSEEN = /^\p{Default_Ignorable_Code_Point}$/u;

/**
 * The one form a target takes everywhere. Characters a reader never sees go
 * first (soft hyphen, zero width space, joiners, variation selectors: every
 * Default_Ignorable_Code_Point). Then NFKC, so fullwidth letters, ligatures
 * and circled numbers fold to plain ones. Then lowercase, and words (letters,
 * marks and numbers, with an inner apostrophe or hyphen) with one space
 * between them and nothing else kept. `’` counts as `'`. Apply it to a label,
 * a spoken target, a gesture target and an agent target before you compare
 * them.
 * @param text - A label or a target.
 * @returns The normal form, or `""` when the text holds no word.
 * @example
 * normalizeIntentTarget("Don’t save"); // "don't save"
 * normalizeIntentTarget("Co\u200Bpy"); // "copy"
 */
export function normalizeIntentTarget(text: string): string {
  const seen = Array.from(text, (char) => (UNSEEN.test(char) ? "" : char)).join(
    "",
  );
  const words =
    seen
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu) ?? [];
  return words
    .map((word) =>
      Array.from(word, (char) => (char === "’" ? "'" : char)).join(""),
    )
    .join(" ");
}

function hear(
  intent: InputIntentName,
  heard: string,
  phrase: string,
): InputIntent | undefined {
  const spoken = normalizeIntentTarget(phrase);
  if (spoken === "") return undefined;
  if (heard === spoken) return { intent, source: "voice" };
  const prefix = `${spoken} `;
  return intent === "activate" && heard.startsWith(prefix)
    ? { intent, source: "voice", target: heard.slice(prefix.length) }
    : undefined;
}

/**
 * Match a whole utterance after lowercasing it and keeping its words. An inner
 * `'` or `-` stays, so "don't" and "built-in" are one word each. Every other
 * mark goes. "next" gives next. "select Copy" gives activate with target "copy".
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
  const heard = normalizeIntentTarget(transcript);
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

function ringInput(field: string, value: number, use: string): RangeError {
  return new RangeError(`${field} is ${received(value)}; use ${use}.`);
}

function ringStep(fn: string, count: number, sweep: number): number {
  if (!Number.isInteger(count) || count < 0) {
    throw ringInput(`${fn} input.count`, count, "a whole number of 0 or more");
  }
  if (sweep === 0 || !(Math.abs(sweep) <= 360)) {
    throw ringInput(
      `${fn} input.sweep`,
      sweep,
      "a number from -360 to 360 other than 0",
    );
  }
  return sweep / count;
}

function ringSpacing(targetMin: number, gap: number): number {
  if (!Number.isFinite(targetMin) || targetMin < 0) {
    throw ringInput(
      "polarRadius input.targetMin",
      targetMin,
      "a finite number of 0 or more (the diameter of one item)",
    );
  }
  if (!Number.isFinite(gap)) {
    throw ringInput(
      "polarRadius input.gap",
      gap,
      "a finite number (the space kept between item edges)",
    );
  }
  const spacing = targetMin + gap;
  if (!Number.isFinite(spacing) || spacing < 0) {
    throw ringInput(
      "polarRadius input.targetMin + input.gap",
      spacing,
      "values whose sum is finite and 0 or more",
    );
  }
  return spacing;
}

/**
 * Where each item of a ring sits. Item `i` is at `startAngle + i * sweep / count`.
 * @param input.count - Number of items.
 * @param input.startAngle - Degrees, 0 is the top, clockwise. Finite. Default 0.
 * @param input.sweep - Degrees shared by the items, -360 to 360. Default 360.
 * @returns One angle in degrees per item.
 * @throws {RangeError} When an input is out of range. The message names the field, the value and what to use.
 */
export function polarAngles(input: {
  count: number;
  startAngle?: number;
  sweep?: number;
}): readonly number[] {
  const { count, startAngle = 0, sweep = 360 } = input;
  const step = ringStep("polarAngles", count, sweep);
  if (!Number.isFinite(startAngle)) {
    throw ringInput(
      "polarAngles input.startAngle",
      startAngle,
      "a finite number of degrees (0 is the top, clockwise)",
    );
  }
  return Array.from({ length: count }, (_, index) => startAngle + index * step);
}

/**
 * The smallest radius that keeps round items apart. Each item is a circle of
 * diameter `targetMin`. Neighbour centres are `targetMin + gap` apart, so the
 * circles never overlap and `gap` is the space between their edges. That is
 * the spacing circle of WCAG 2.5.8. Square boxes around round items can still
 * overlap at the corners. Same unit as `targetMin`. 0 for fewer than 2 items.
 * @param input.count - Number of items.
 * @param input.targetMin - Diameter of one item.
 * @param input.gap - Space kept between the edges of neighbours. Default 0.
 * @param input.sweep - Same as `polarAngles`. Default 360.
 * @returns The radius.
 * @throws {RangeError} When an input is out of range. The message names the field, the value and what to use.
 */
export function polarRadius(input: {
  count: number;
  gap?: number;
  sweep?: number;
  targetMin: number;
}): number {
  const { count, gap = 0, sweep = 360, targetMin } = input;
  const step = ringStep("polarRadius", count, sweep);
  const spacing = ringSpacing(targetMin, gap);
  return count < 2
    ? 0
    : spacing / (2 * Math.sin((Math.abs(step) * Math.PI) / 360));
}
