import { normalizeIntentTarget } from "./intent-target";
import { type InputIntentName, inputIntents } from "./intents";

export { normalizeIntentTarget } from "./intent-target";
export { type InputIntentName, inputIntents } from "./intents";
export { MAX_ITEMS_PER_RING, polarAngles, polarRadius } from "./ring";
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
