"use client";

import {
  type ReactElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { StyleSheet, Text as NativeText, View } from "react-native";

import { useTheme } from "../theme/theme-provider";

import { typeStyle } from "./type-style";

/** Points kept between the edges of neighbours on a ring. */
export const RING_GAP = 8;

const DANGER_WINDOW = 5000;
const LABEL_WIDTH = 96;

const styles = StyleSheet.create({
  caption: { textAlign: "center" },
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

/**
 * The visible label under a ring item. The item's accessibility label holds
 * the same text, and this view ignores touches so it never blocks a neighbour.
 */
export function RingItemLabel({
  children,
  size,
}: {
  readonly children: string;
  readonly size: number;
}): ReactElement {
  const theme = useTheme();
  return (
    <View
      pointerEvents="none"
      style={[
        styles.label,
        { left: (size - LABEL_WIDTH) / 2, top: size + theme.spacing[1] },
      ]}
    >
      <NativeText
        style={[...typeStyle(theme, "caption", "foreground"), styles.caption]}
      >
        {children}
      </NativeText>
    </View>
  );
}
