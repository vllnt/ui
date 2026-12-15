import { received } from "./received";

/** An item paired with a React key that survives edits to other items. */
export type OccurrenceKeyed<TItem> = {
  readonly item: TItem;
  readonly key: string;
};

/** Arrow keys that move focus along one axis, or along both. */
export type RovingOrientation = "both" | "horizontal" | "vertical";

/** Inputs of {@link rovingTarget}. */
export type RovingTargetOptions = {
  /** Index of the item that has focus. */
  readonly current: number;
  /** Whether each item can take focus, in order. */
  readonly enabled: readonly boolean[];
  /** The pressed key, as in `KeyboardEvent.key`. */
  readonly key: string;
  /** Wrap from the last item to the first, and back. */
  readonly loop: boolean;
  /** Arrow keys that move focus. Defaults to `"both"`, the keys of the `next` and `previous` intents. */
  readonly orientation?: RovingOrientation;
  /** Items PageUp and PageDown skip, a positive integer. Without it, PageUp and PageDown do nothing. */
  readonly pageStep?: number;
};

const FORWARD_KEYS: Readonly<Record<RovingOrientation, readonly string[]>> = {
  both: ["ArrowDown", "ArrowRight"],
  horizontal: ["ArrowRight"],
  vertical: ["ArrowDown"],
};

const BACKWARD_KEYS: Readonly<Record<RovingOrientation, readonly string[]>> = {
  both: ["ArrowLeft", "ArrowUp"],
  horizontal: ["ArrowLeft"],
  vertical: ["ArrowUp"],
};

/**
 * Keys items that have no id and may repeat, such as labels, tags or
 * transcript lines. A key is the item's identity text plus the number of
 * identical items before it, so an equal item keeps its key when others are
 * inserted or removed around it, and two equal items never share a key.
 *
 * @param items - items to key, in render order.
 * @param identity - text that makes two items "the same", for example a label.
 * @returns each item with its React key.
 * @example
 * keyByOccurrence(["a", "b", "a"], (text) => text).map(({ key }) => key); // ["a-0", "b-0", "a-1"]
 */
export function keyByOccurrence<TItem>(
  items: readonly TItem[],
  identity: (item: TItem) => string,
): readonly OccurrenceKeyed<TItem>[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const text = identity(item);
    const occurrence = seen.get(text) ?? 0;
    seen.set(text, occurrence + 1);
    return { item, key: `${text}-${occurrence.toString()}` };
  });
}

function arrowStep(key: string, orientation: RovingOrientation): -1 | 0 | 1 {
  if (FORWARD_KEYS[orientation].includes(key)) return 1;
  if (BACKWARD_KEYS[orientation].includes(key)) return -1;
  return 0;
}

function enabledIndexes(
  enabled: readonly boolean[],
  current: number,
): number[] {
  return enabled.flatMap((canFocus, index) =>
    canFocus || index === current ? [index] : [],
  );
}

function checkPageStep(pageStep: number | undefined): void {
  if (pageStep === undefined) return;
  if (Number.isInteger(pageStep) && pageStep > 0) return;
  throw new RangeError(
    `rovingTarget pageStep is ${received(pageStep)}; use a positive integer.`,
  );
}

function edgeTarget({
  current,
  enabled,
  key,
}: RovingTargetOptions): number | undefined {
  if (key !== "Home" && key !== "End") return undefined;
  const edge =
    key === "Home" ? enabled.indexOf(true) : enabled.lastIndexOf(true);
  return edge < 0 ? current : edge;
}

function targetPosition(
  { key, loop, orientation = "both", pageStep }: RovingTargetOptions,
  position: number,
  count: number,
): number | undefined {
  if (pageStep !== undefined && key === "PageUp") {
    return Math.max(position - pageStep, 0);
  }
  if (pageStep !== undefined && key === "PageDown") {
    return Math.min(position + pageStep, count - 1);
  }
  const step = arrowStep(key, orientation);
  if (step === 0) return undefined;
  const next = position + step;
  return loop ? (next + count) % count : Math.min(Math.max(next, 0), count - 1);
}

/**
 * Picks the item a key press moves focus to in a roving-tabindex group
 * (WAI-ARIA APG, "Keyboard Navigation Inside Components"). Arrows count the
 * enabled items and the focused one, so they still move focus off an item
 * that became disabled; they step to the next such item and wrap past the
 * last when `loop` holds. Home and End jump to the first and last enabled
 * item, also from a disabled focused item. With `pageStep`, PageUp and
 * PageDown skip `pageStep` items and stop at the ends. The arrow keys are
 * those of the `next` and `previous` input intents. It does not read modifier
 * keys or `defaultPrevented`; a renderer checks them first.
 *
 * A renderer calls `preventDefault` whenever it gets an index back, so the
 * page does not scroll when a key applies but focus stays, such as ArrowDown
 * on the last item without `loop`.
 *
 * @param options - The focused index, which items can take focus, the key, the wrap rule, the axis and the page step.
 * @returns The index to focus: `current` when the key applies but focus stays, `undefined` when the key does not apply or `current` is not an index of `enabled`.
 * @throws {RangeError} When `pageStep` is not a positive integer, whatever the key.
 * @example
 * rovingTarget({ current: 2, enabled: [true, true, true], key: "ArrowRight", loop: true }); // 0
 * rovingTarget({ current: 2, enabled: [true, true, true], key: "ArrowRight", loop: false }); // 2
 */
export function rovingTarget(options: RovingTargetOptions): number | undefined {
  const { current, enabled, pageStep } = options;
  checkPageStep(pageStep);
  const indexes = enabledIndexes(enabled, current);
  const position = indexes.indexOf(current);
  if (position < 0) return undefined;
  const edge = edgeTarget(options);
  if (edge !== undefined) return edge;
  const nextPosition = targetPosition(options, position, indexes.length);
  return nextPosition === undefined ? undefined : indexes[nextPosition];
}
