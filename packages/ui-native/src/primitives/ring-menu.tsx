"use client";

import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { NativeTheme } from "@vllnt/ui-core";
import { normalizeIntentTarget } from "@vllnt/ui-core/intent-target";
import { StyleSheet, Text as NativeText, View } from "react-native";

import { useTheme } from "../theme/theme-provider";

import { decorativeProps } from "./accessibility";
import { type IntentHandlers, useIntentTarget } from "./intent-scope";
import { TextColorContext } from "./text-color";
import { typeStyle } from "./type-style";

/**
 * Points kept between the edges of neighbours on a ring.
 *
 * @internal
 */
export const RING_GAP = 8;

/**
 * Points each ring past the first adds beyond one step, for the labels of the
 * ring inside it. It clears labels up to 56 points wide, about seven
 * characters of caption text.
 *
 * @internal
 */
export const RING_BAND = 48;

/**
 * The colour a package `Icon` or `Text` takes inside a ring item: the paired
 * foreground when the item waits on the destructive fill or sits on the
 * primary fill as a pressed toggle, red for a danger item at rest, and its own
 * tone for any other.
 *
 * @param theme - The theme to read the colours from.
 * @param item - The item's tone, and whether it waits or is a pressed toggle.
 * @internal
 */
export function ringGlyphColor(
  theme: NativeTheme,
  item: {
    readonly pending: boolean;
    readonly pressed?: boolean;
    readonly tone?: "danger" | "default";
  },
): string | undefined {
  if (item.pending) return theme.colors.destructiveForeground;
  if (item.pressed === true) return theme.colors.primaryForeground;
  return item.tone === "danger" ? theme.colors.destructive : undefined;
}

/**
 * The decorative glyph of a ring item, coloured for the fill behind it by
 * {@link ringGlyphColor}. Assistive technology skips it, so the item's label
 * says what the item does. Draws nothing when the item has no glyph.
 *
 * @internal
 */
export function RingItemGlyph({
  children,
  ...item
}: {
  readonly children: ReactNode;
  readonly pending: boolean;
  readonly pressed?: boolean;
  readonly tone?: "danger" | "default";
}): null | ReactElement {
  const theme = useTheme();
  if (children === undefined) return null;
  return (
    <TextColorContext value={ringGlyphColor(theme, item)}>
      <View {...decorativeProps}>{children}</View>
    </TextColorContext>
  );
}

const DANGER_WINDOW = 5000;
const LABEL_WIDTH = 96;

/** How far along an axis a direction must lean for a label to move off the centre line on it: sin 30°, where the web label's shift is full. */
const LABEL_SIDE_EDGE = 0.5;

const styles = StyleSheet.create({
  label: { position: "absolute", width: LABEL_WIDTH },
});

/**
 * Asks for a second `activate` on a danger item. The first arms the item for
 * 5 seconds; the same item again inside that window confirms. Building block
 * of `RadialMenu` and `OrbitalMenu`.
 *
 * @returns `confirmed(key)`, which is `true` on the second `activate`;
 *   `disarm()`, which forgets the first; and `pending`, the key that waits.
 * @internal
 */
export function useDangerGate(): {
  readonly confirmed: (key: string) => boolean;
  readonly disarm: () => void;
  readonly pending?: string;
} {
  const [pending, setPending] = useState<string>();
  const waiting = useRef<
    undefined | { key: string; timer: ReturnType<typeof setTimeout> }
  >(undefined);
  const disarm = useCallback((): void => {
    if (waiting.current !== undefined) {
      clearTimeout(waiting.current.timer);
      waiting.current = undefined;
      setPending(undefined);
    }
  }, []);
  const confirmed = useCallback(
    (key: string): boolean => {
      const again = waiting.current?.key === key;
      disarm();
      if (!again) {
        waiting.current = { key, timer: setTimeout(disarm, DANGER_WINDOW) };
        setPending(key);
      }
      return again;
    },
    [disarm],
  );
  useEffect(() => disarm, [disarm]);
  return { confirmed, disarm, pending };
}

type Side = -1 | 0 | 1;

/** Which side of a point a label sits on: `1` for after it, `-1` for before it and `0` for centred on it. */
function sideOf(component: number): Side {
  if (component > LABEL_SIDE_EDGE) return 1;
  if (component < -LABEL_SIDE_EDGE) return -1;
  return 0;
}

const TEXT_ALIGN: Readonly<Record<Side, "center" | "left" | "right">> = {
  "-1": "right",
  0: "center",
  1: "left",
};

/**
 * The visible label of a ring item, placed outside its circle on the ray from
 * the hub through the item, so a neighbour never covers it. The item's
 * accessibility label holds the same text, and this view ignores touches so it
 * never blocks a neighbour.
 *
 * The label keeps its distance on the eight compass sides: centred above or
 * below an item at the top or bottom of the ring, starting past an item on the
 * right and ending before one on the left, and at the matching corner between.
 * It sits outside the menu's box, so leave room around the menu.
 *
 * @internal
 */
export function RingItemLabel({
  angle,
  children,
  size,
}: {
  /** Degrees clockwise from the top, the angle the item sits at on its ring. */
  readonly angle: number;
  readonly children: string;
  readonly size: number;
}): ReactElement {
  const theme = useTheme();
  const { lineHeight } = theme.typography.scale.caption;
  const radians = (angle * Math.PI) / 180;
  const reach = size / 2 + RING_GAP;
  const across = sideOf(Math.sin(radians));
  const up = sideOf(Math.cos(radians));
  return (
    <View
      pointerEvents="none"
      style={[
        styles.label,
        {
          left:
            size / 2 +
            reach * Math.sin(radians) +
            ((across - 1) * LABEL_WIDTH) / 2,
          top:
            size / 2 - reach * Math.cos(radians) - ((up + 1) * lineHeight) / 2,
        },
      ]}
    >
      <NativeText
        style={[
          ...typeStyle(theme, "caption", "foreground"),
          { textAlign: TEXT_ALIGN[across] },
        ]}
      >
        {children}
      </NativeText>
    </View>
  );
}

const warned = /* @__PURE__ */ new Set<string>();

function warnOnce(message: string): void {
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(message);
  }
}

/**
 * Warns once per message about a child the menu draws nothing for: a child
 * that is not an item part, such as one inside a Fragment or a wrapper, and an
 * item past `max`. Call it behind a development-build check.
 *
 * @internal
 */
export function diagnoseChildren({
  component,
  found,
  isItem,
  label,
  max,
}: {
  /** The name of the menu, such as `"RadialMenu"`. Its item part is `<component>Item`. */
  readonly component: string;
  /** The children the menu got, from `Children.toArray`. */
  readonly found: readonly ReactNode[];
  /** Whether a child is an item part of the menu. */
  readonly isItem: (child: ReactNode) => boolean;
  /** The menu's `label`, which names it in the warning. */
  readonly label: string;
  /** The most items the menu draws. Leave it out for a menu that draws them all. */
  readonly max?: number;
}): void {
  const items = found.filter((child) => isItem(child)).length;
  const part = `${component}Item`;
  if (max !== undefined && items > max) {
    warnOnce(
      `[${component}] "${label}" has ${items} items; the menu draws the first ${max}. Use a list for more.`,
    );
  }
  const hidden = found.length - items;
  if (hidden === 0) return;
  const one = hidden === 1;
  warnOnce(
    `[${component}] "${label}" has ${hidden} ${one ? "child that is" : "children that are"} not ${"AEIOU".includes(part.slice(0, 1)) ? "an" : "a"} ${part}, so the menu draws ${one ? "it" : "none of them"}. Put each ${part} directly inside ${component}, not in a Fragment or a wrapper.`,
  );
}

/** What a ring menu has to know about an item to move to it, run it and ask twice. */
export type RingRow = {
  readonly item: {
    readonly label: string;
    readonly tone?: "danger" | "default";
  };
  readonly key: string;
};

/** What {@link useRingIntents} needs to answer the four intents. */
export type RingIntents<TRow extends RingRow> = {
  /** Whether the menu answers intents now. */
  readonly active: boolean;
  /** What `dismiss` does. Without it the menu leaves `dismiss` unhandled. */
  readonly dismiss?: () => void;
  /** The rows an item can run from. A disabled row is not one of them. */
  readonly enabled: readonly TRow[];
  /** Gives the row `key` the focus an `activate` aims at. */
  readonly focus: (key: string) => void;
  readonly gate: ReturnType<typeof useDangerGate>;
  /** Moves focus like the arrow key, `"ArrowRight"` or `"ArrowLeft"`. */
  readonly move: (key: string) => void;
  /** Runs a row, as a press does. */
  readonly select: (row: TRow) => void;
  /** The row that holds focus. */
  readonly stop?: TRow;
};

/**
 * Answers the four intents with the code a key runs. `next` and `previous`
 * move focus like an arrow key, `dismiss` runs what the menu does on Escape,
 * and `activate` runs the focused item or the one a `target` label names,
 * after the danger gate lets it through. When no item can run, the menu takes
 * `dismiss` and nothing else, so the scope reports the rest as ignored.
 *
 * @internal
 */
export function useRingIntents<TRow extends RingRow>({
  active,
  dismiss,
  enabled,
  focus,
  gate,
  move,
  select,
  stop,
}: RingIntents<TRow>): void {
  const activate = (target: string | undefined): void => {
    const wanted =
      target === undefined ? undefined : normalizeIntentTarget(target);
    const row =
      wanted === undefined
        ? stop
        : enabled.find(
            ({ item }) => normalizeIntentTarget(item.label) === wanted,
          );
    if (row === undefined) return;
    focus(row.key);
    if (row.item.tone === "danger" && !gate.confirmed(row.key)) return;
    gate.disarm();
    select(row);
  };
  const step = (key: string): void => {
    gate.disarm();
    move(key);
  };
  const handlers: IntentHandlers = {
    ...(dismiss === undefined
      ? {}
      : {
          dismiss: () => {
            dismiss();
          },
        }),
    ...(enabled.length === 0
      ? {}
      : {
          activate: (intent) => {
            activate(intent.target);
          },
          next: () => {
            step("ArrowRight");
          },
          previous: () => {
            step("ArrowLeft");
          },
        }),
  };
  useIntentTarget(handlers, {
    active,
    labels: enabled.map(({ item }) => item.label),
  });
}
