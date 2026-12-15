"use client";

import {
  type ReactElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { NativeTheme } from "@vllnt/ui-core";
import { StyleSheet, Text as NativeText, View } from "react-native";

import { useTheme } from "../theme/theme-provider";

import { typeStyle } from "./type-style";

/** Points kept between the edges of neighbours on a ring. */
export const RING_GAP = 8;

/**
 * Points each ring past the first adds beyond one step, for the labels of the
 * ring inside it. It clears labels up to 56 points wide, about seven
 * characters of caption text.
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
 */
export function ringGlyphColor(
  theme: NativeTheme,
  item: {
    readonly pending: boolean;
    readonly pressed: boolean;
    readonly tone?: "danger" | "default";
  },
): string | undefined {
  if (item.pending) return theme.colors.destructiveForeground;
  if (item.pressed) return theme.colors.primaryForeground;
  return item.tone === "danger" ? theme.colors.destructive : undefined;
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
 * It sits outside the toolbar's box, so leave room around the toolbar.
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
