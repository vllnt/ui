/**
 * The pure parts of the `Toaster`'s props: where it sits, and which key
 * moves focus to it.
 */

type OffsetValue = number | string;

/** A distance from the screen edge: one for every edge, or one per edge. */
type ToasterOffset =
  | OffsetValue
  | {
      bottom?: OffsetValue;
      left?: OffsetValue;
      right?: OffsetValue;
      top?: OffsetValue;
    };

const EDGES = ["top", "right", "bottom", "left"] as const;

const MODIFIERS = {
  altKey: "alt",
  ctrlKey: "ctrl",
  metaKey: "meta",
  shiftKey: "shift",
} as const;

function toLength(value: OffsetValue): string {
  return typeof value === "number" ? `${value}px` : value;
}

/**
 * The CSS variables that carry an offset: `--toaster-<name>` for one distance,
 * or `--toaster-<name>-<edge>` for each edge given. `left` and `right` are the
 * start and end edges, as the positions are.
 */
function offsetVariables(
  name: string,
  offset: ToasterOffset | undefined,
): Record<string, string> {
  if (offset === undefined) {
    return {};
  }
  if (typeof offset !== "object") {
    return { [`--toaster-${name}`]: toLength(offset) };
  }
  return Object.fromEntries(
    EDGES.flatMap((edge) => {
      const value = offset[edge];
      return value === undefined
        ? []
        : [[`--toaster-${name}-${edge}`, toLength(value)]];
    }),
  );
}

function isModifier(code: string): code is keyof typeof MODIFIERS {
  return code in MODIFIERS;
}

function keyName(code: string): string {
  const letterOrDigit = /^(?:Key|Digit)(.)$/.exec(code)?.[1];
  return letterOrDigit?.toLowerCase() ?? code;
}

/**
 * Turns sonner's `hotkey`, key codes like `["altKey", "KeyT"]`, into ui-sdk's
 * shortcut, `"alt+t"`. Modifiers come first, as ui-sdk reads the last key as
 * the one to press.
 */
function toShortcut(hotkey: readonly string[]): string {
  const modifiers = hotkey.filter(isModifier).map((code) => MODIFIERS[code]);
  const keys = hotkey.filter((code) => !isModifier(code)).map(keyName);
  return [...modifiers, ...keys].join("+");
}

export { offsetVariables, type ToasterOffset, toShortcut };
