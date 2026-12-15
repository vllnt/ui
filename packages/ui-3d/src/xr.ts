import {
  type GestureEvent,
  gestureToIntent,
  type InputIntent,
  type IntentProvider,
} from "@vllnt/ui-core/spatial";

/** The part of a WebXR `XRSession` this package reads, so it needs no WebXR typings. */
export type XrSessionLike = {
  addEventListener(type: "select" | "squeeze", listener: () => void): void;
  removeEventListener(type: "select" | "squeeze", listener: () => void): void;
};

const selectGesture: GestureEvent = { kind: "pinch", phase: "end" };
const squeezeGesture: GestureEvent = { kind: "grab", phase: "end" };

/**
 * Turns the headset's two primary inputs into intents: `select` (a pinch or
 * trigger release) activates and `squeeze` (a grip release) dismisses. Both
 * events fire after the release, which is when `gestureToIntent` acts.
 * How a headset maps a hand pose to these events is up to its browser.
 * @param session - The `XRSession`, or anything with its two event methods.
 * @returns A provider. Pass it to an `IntentScope`.
 * @example
 * const stop = createXrIntentProvider(session).start((intent) => handle(intent));
 */
export function createXrIntentProvider(session: XrSessionLike): IntentProvider {
  return {
    start: (emit) => {
      const pairs: readonly (readonly ["select" | "squeeze", () => void])[] = [
        ["select", forward(selectGesture, emit)],
        ["squeeze", forward(squeezeGesture, emit)],
      ];
      pairs.forEach(([type, listener]) => {
        session.addEventListener(type, listener);
      });
      return () => {
        pairs.forEach(([type, listener]) => {
          session.removeEventListener(type, listener);
        });
      };
    },
  };
}

function forward(
  gesture: GestureEvent,
  emit: (intent: InputIntent) => void,
): () => void {
  return () => {
    const intent = gestureToIntent(gesture);
    if (intent !== undefined) emit(intent);
  };
}
