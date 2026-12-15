"use client";

import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
  useState,
} from "react";

import type { NativeTheme } from "@vllnt/ui-core";
import { normalizeIntentTarget } from "@vllnt/ui-core/intent-target";
import {
  MAX_ITEMS_PER_RING,
  polarAngles,
  polarRadius,
} from "@vllnt/ui-core/ring";
import {
  type AccessibilityActionEvent,
  StyleSheet,
  Text as NativeText,
  View,
  type ViewProps,
} from "react-native";

import {
  decorativeProps,
  useAnnounceOnChange,
} from "../../../primitives/accessibility";
import {
  type IntentHandlers,
  useIntentTarget,
} from "../../../primitives/intent-scope";
import { interactionTokens } from "../../../primitives/interaction-state";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import {
  keyByOccurrence,
  type OccurrenceKeyed,
} from "../../../primitives/occurrence-keys";
import {
  RING_BAND,
  RING_GAP,
  ringGlyphColor,
  RingItemLabel,
  useDangerGate,
} from "../../../primitives/ring-menu";
import { TextColorContext } from "../../../primitives/text-color";
import { typeStyle } from "../../../primitives/type-style";
import {
  type RovingGroup,
  useRovingGroup,
  useRovingItem,
} from "../../../primitives/use-roving-group";
import { useTheme } from "../../../theme/theme-provider";

/** One action of an {@link OrbitalMenu}. `OrbitalMenu` reads its props and draws the button. */
export type OrbitalMenuItemProps = {
  /** Stops the item from taking a press, a key or an intent. */
  readonly disabled?: boolean;
  /** Decorative glyph inside the item. Assistive technology skips it, so `label` says what the item does. A package `Icon` or `Text` takes the item's colour: red on a danger item, the destructive foreground while it waits for a second `activate`, the primary foreground on a pressed toggle. A glyph you draw yourself keeps its own colour, so pick one that reads on all three. */
  readonly icon?: ReactNode;
  /** The visible text and the accessible name. A voice command or an agent names the item by it. */
  readonly label: string;
  /** Called with `value` when a press, a key or an intent runs the item. */
  readonly onSelect?: (value: string) => void;
  /** Makes the item a toggle: a screen reader reads `true` as selected. Leave it out for an item that is not a toggle. */
  readonly pressed?: boolean;
  /** `"danger"` makes a voice, gesture or agent `activate` come twice within 5 seconds. A press or a key runs it at once. Defaults to `"default"`. */
  readonly tone?: "danger" | "default";
  /** Names the item in `onSelect`. */
  readonly value: string;
};

/** Props for {@link OrbitalMenu}. */
export type OrbitalMenuProps = Omit<ViewProps, "children"> & {
  /** `OrbitalMenuItem` parts as direct children, placed clockwise from `startAngle`, eight to a ring. A child inside a Fragment or a wrapper draws nothing. Development builds warn about it. */
  readonly children: ReactNode;
  /** Short text at the centre, such as the name of the tool in use. Leave it out for an empty centre. */
  readonly hubLabel?: string;
  /** Names the toolbar for assistive technology, such as "Canvas tools". iOS ignores a label on a container, so each item reads it as its hint. */
  readonly label: string;
  /** Called on Escape, on the screen reader's dismiss action and on a `dismiss` intent. The menu stays on screen: the app decides what dismissing means. Without it, all three do nothing. */
  readonly onDismiss?: () => void;
  readonly ref?: Ref<View>;
  /** Where the first item of each ring sits, in degrees clockwise from the top. Defaults to `0`. */
  readonly startAngle?: number;
};

const ACTIONS = [
  { name: "activate" },
  { label: "Next item", name: "increment" },
  { label: "Previous item", name: "decrement" },
];

const DISMISSIBLE_ACTIONS = [
  { name: "activate" },
  { label: "Dismiss", name: "dismiss" },
  { label: "Next item", name: "increment" },
  { label: "Previous item", name: "decrement" },
  { name: "escape" },
];

const styles = StyleSheet.create({
  caption: { textAlign: "center" },
  hub: { alignItems: "center", justifyContent: "center", position: "absolute" },
  item: {
    alignItems: "center",
    borderWidth: 1,
    justifyContent: "center",
    position: "absolute",
  },
});

type Row = OccurrenceKeyed<OrbitalMenuItemProps>;

/**
 * An item of an {@link OrbitalMenu}. `OrbitalMenu` reads its props and draws
 * the button.
 *
 * @example
 * ```tsx
 * <OrbitalMenuItem label="Copy" onSelect={copy} value="copy" />
 * ```
 */
function OrbitalMenuItem(_props: OrbitalMenuItemProps): null {
  return null;
}
OrbitalMenuItem.displayName = "OrbitalMenuItem";

const isItem = (
  child: ReactNode,
): child is ReactElement<OrbitalMenuItemProps> =>
  isValidElement(child) && child.type === OrbitalMenuItem;

const warned = /* @__PURE__ */ new Set<string>();

function diagnose(label: string, found: readonly ReactNode[]): void {
  const hidden = found.filter((child) => !isItem(child)).length;
  if (hidden === 0) return;
  const one = hidden === 1;
  const message = `[OrbitalMenu] "${label}" has ${hidden} ${one ? "child that is" : "children that are"} not an OrbitalMenuItem, so the menu draws ${one ? "it" : "none of them"}. Put each OrbitalMenuItem directly inside OrbitalMenu, not in a Fragment or a wrapper.`;
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(message);
  }
}

type Placed = {
  readonly angle: number;
  readonly radius: number;
  readonly row: Row;
};

type Layout = { readonly outer: number; readonly placed: readonly Placed[] };

/**
 * The angle of each item of a ring. The first ring spreads its items evenly.
 * Each ring past it sits on the eight slots of a full ring, half a slot on
 * from the ring inside, so its items fall between the rays that carry the
 * labels of the ring inside, and a ring of fewer than eight takes every slot
 * it can reach.
 */
function anglesOf(
  ring: number,
  count: number,
  startAngle: number,
): readonly number[] {
  if (ring === 0) return polarAngles({ count, startAngle });
  const slot = 360 / MAX_ITEMS_PER_RING;
  return Array.from(
    { length: count },
    (_, index) =>
      startAngle +
      (ring % 2) * (slot / 2) +
      Math.floor((index * MAX_ITEMS_PER_RING) / count) * slot,
  );
}

/**
 * Splits the rows into rings of eight. A ring sits at the radius `polarRadius`
 * gives for its items, and never closer than one step (`targetMin` plus the
 * gap) and a label band (`RING_BAND`) to the ring inside it, which leaves room
 * for the labels of that ring. The hub counts as a ring of radius 0.
 */
function arrange(
  rows: readonly Row[],
  startAngle: number,
  targetMin: number,
): Layout {
  return Array.from(
    { length: Math.ceil(rows.length / MAX_ITEMS_PER_RING) },
    (_, ring) =>
      rows.slice(ring * MAX_ITEMS_PER_RING, (ring + 1) * MAX_ITEMS_PER_RING),
  ).reduce<Layout>(
    ({ outer, placed }, ring, at) => {
      const radius = Math.max(
        outer + targetMin + RING_GAP + (at === 0 ? 0 : RING_BAND),
        polarRadius({ count: ring.length, gap: RING_GAP, targetMin }),
      );
      const angles = anglesOf(at, ring.length, startAngle);
      return {
        outer: radius,
        placed: [
          ...placed,
          ...ring.map((row, index) => ({
            angle: angles[index] ?? startAngle,
            radius,
            row,
          })),
        ],
      };
    },
    { outer: 0, placed: [] },
  );
}

type MenuModel = {
  readonly group: RovingGroup<string>;
  readonly move: (key: string) => void;
  readonly onDismiss?: () => void;
  readonly pending?: string;
  readonly rows: readonly Row[];
  readonly select: (row: Row) => void;
  readonly setFocused: (key: string) => void;
  readonly stop?: Row;
};

/**
 * Answers the four intents with the code a key runs. `next` and `previous`
 * move focus like an arrow key, `dismiss` calls `onDismiss` like Escape, and
 * `activate` runs the focused item or the one a `target` label names, after
 * the danger gate lets it through. When no item can run, the menu takes
 * `dismiss` and nothing else, so the scope reports the rest as ignored.
 */
function useOrbitalIntents(
  menu: MenuModel,
  enabled: readonly Row[],
  gate: ReturnType<typeof useDangerGate>,
): void {
  const { group, move, onDismiss, select, setFocused, stop } = menu;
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
    setFocused(row.key);
    group.focus(row.key);
    if (row.item.tone === "danger" && !gate.confirmed(row.key)) return;
    select(row);
  };
  const handlers: IntentHandlers = {
    ...(onDismiss === undefined
      ? {}
      : {
          dismiss: () => {
            onDismiss();
          },
        }),
    ...(enabled.length === 0
      ? {}
      : {
          activate: (intent) => {
            activate(intent.target);
          },
          next: () => {
            gate.disarm();
            move("ArrowRight");
          },
          previous: () => {
            gate.disarm();
            move("ArrowLeft");
          },
        }),
  };
  useIntentTarget(handlers, {
    active: true,
    labels: enabled.map(({ item }) => item.label),
  });
}

/**
 * Holds what the toolbar knows: its items, the item with focus and the danger
 * item that waits for a second `activate`. It also wires the intents and
 * speaks the danger confirmation.
 */
function useOrbitalMenu(
  children: ReactNode,
  label: string,
  onDismiss: (() => void) | undefined,
): MenuModel {
  const found = Children.toArray(children);
  if (process.env.NODE_ENV !== "production") diagnose(label, found);
  const rows = keyByOccurrence(
    found.filter(isItem).map((child) => child.props),
    (item) => item.value,
  );
  const enabled = rows.filter(({ item }) => item.disabled !== true);
  const group = useRovingGroup<string>();
  const [focused, setFocused] = useState<string>();
  const gate = useDangerGate();
  const stop = enabled.find(({ key }) => key === focused) ?? enabled[0];
  const order = rows.map(({ key }) => key);
  const model: MenuModel = {
    group,
    move: (key) => {
      const target =
        stop === undefined
          ? undefined
          : group.move(stop.key, key, { loop: true, order });
      if (target !== undefined) setFocused(target);
    },
    onDismiss,
    pending: gate.pending,
    rows,
    select: ({ item }) => {
      gate.disarm();
      item.onSelect?.(item.value);
    },
    setFocused,
    stop,
  };
  useOrbitalIntents(model, enabled, gate);
  const waiting = rows.find(({ key }) => key === gate.pending);
  useAnnounceOnChange(
    waiting === undefined
      ? undefined
      : `${waiting.item.label}. Activate again to confirm.`,
  );
  return model;
}

function actionHandlers(
  menu: MenuModel,
  row: Row,
): Record<string, (() => void) | undefined> {
  return {
    activate: () => {
      menu.select(row);
    },
    decrement: () => {
      menu.move("ArrowLeft");
    },
    dismiss: menu.onDismiss,
    escape: menu.onDismiss,
    increment: () => {
      menu.move("ArrowRight");
    },
  };
}

function handleKey(menu: MenuModel, row: Row, key: string): void {
  if (key === "Escape") menu.onDismiss?.();
  else if (key === "Enter" || key === " ") menu.select(menu.stop ?? row);
  else menu.move(key);
}

type OrbitalItemProps = {
  /** Degrees clockwise from the top. */
  readonly angle: number;
  /** Side of the toolbar's square box. */
  readonly extent: number;
  readonly hint: string;
  readonly menu: MenuModel;
  /** Distance from the hub to the item's centre. */
  readonly radius: number;
  readonly row: Row;
  readonly size: number;
};

/** The fill of an item: destructive while it waits, primary on a pressed toggle, the page background otherwise. */
function fillOf(
  theme: NativeTheme,
  pending: boolean,
  pressed: boolean,
): string {
  if (pending) return theme.colors.destructive;
  return pressed ? theme.colors.primary : theme.colors.background;
}

/** The decorative glyph of an item, coloured for the fill behind it. */
function ItemGlyph({
  children,
  ...item
}: {
  readonly children: ReactNode;
  readonly pending: boolean;
  readonly pressed: boolean;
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

function OrbitalItem({
  angle,
  extent,
  hint,
  menu,
  radius,
  row,
  size,
}: OrbitalItemProps): ReactElement {
  const theme = useTheme();
  const radians = (angle * Math.PI) / 180;
  const place = {
    left: extent / 2 + radius * Math.sin(radians) - size / 2,
    top: extent / 2 - radius * Math.cos(radians) - size / 2,
  };
  const { group, onDismiss, pending, setFocused } = menu;
  const { disabled, icon, label, pressed, tone } = row.item;
  const reference = useRovingItem({
    disabled: disabled === true,
    group,
    itemKey: row.key,
  });
  const actions = actionHandlers(menu, row);
  const available = onDismiss === undefined ? ACTIONS : DISMISSIBLE_ACTIONS;
  const waiting = pending === row.key;
  return (
    <InteractivePressable
      accessibilityActions={disabled === true ? undefined : available}
      accessibilityHint={hint}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true, selected: pressed }}
      disabled={disabled}
      filled
      onAccessibilityAction={(event: AccessibilityActionEvent) => {
        actions[event.nativeEvent.actionName]?.();
      }}
      onFocus={() => {
        setFocused(row.key);
      }}
      onKeyDown={(event) => {
        handleKey(menu, row, event.nativeEvent.key);
      }}
      onPress={() => {
        menu.select(row);
      }}
      ref={reference}
      style={[
        styles.item,
        place,
        {
          backgroundColor: fillOf(theme, waiting, pressed === true),
          borderColor:
            tone === "danger" ? theme.colors.destructive : theme.colors.border,
          borderRadius: theme.radius.full,
          height: size,
          width: size,
        },
      ]}
    >
      <ItemGlyph pending={waiting} pressed={pressed === true} tone={tone}>
        {icon}
      </ItemGlyph>
      <RingItemLabel angle={angle} size={size}>
        {label}
      </RingItemLabel>
    </InteractivePressable>
  );
}

/**
 * Up to eight actions per ring around a hub, always on screen, with more rings
 * as the list grows. A press, a hardware key, a screen reader action, a voice
 * command, a gesture or an agent each run the same code. The arrow keys, Home
 * and End move between items and wrap, across rings in list order; Enter and
 * Space run the focused item; Escape calls `onDismiss`. A screen reader reads
 * each item with its label and offers activate, next and previous as actions,
 * plus dismiss when the app can dismiss.
 *
 * Inside an `IntentScope`, `next` and `previous` move focus, `activate` runs
 * the focused item or the one a `target` label names, and `dismiss` calls
 * `onDismiss`. An item with `tone="danger"` needs two `activate` intents on it
 * within 5 seconds and says so to the screen reader; a press or a key runs it
 * at once.
 *
 * Each item is at least `targetMin` points wide (44 by default) and the radius
 * keeps neighbours 8 points apart, from `polarRadius` in
 * `@vllnt/ui-core/spatial`. Each ring past the first turns half a slot from
 * the ring inside and sits a 48 point band beyond it, so the labels of the
 * ring inside stay clear for one to sixteen items. That holds for labels up to
 * 56 points wide, about seven characters: keep labels short. An `activate`
 * intent gives the item focus, as a key press does.
 *
 * @example
 * ```tsx
 * <OrbitalMenu hubLabel="Tools" label="Canvas tools" onDismiss={hideTools}>
 *   <OrbitalMenuItem label="Select" onSelect={pick} pressed value="select" />
 *   <OrbitalMenuItem label="Delete" tone="danger" value="delete" />
 * </OrbitalMenu>
 * ```
 */
function OrbitalMenu({
  children,
  hubLabel,
  label,
  onDismiss,
  ref,
  startAngle = 0,
  style,
  ...props
}: OrbitalMenuProps): ReactElement {
  const theme = useTheme();
  const { targetMin } = interactionTokens(theme);
  const menu = useOrbitalMenu(children, label, onDismiss);
  const { outer, placed } = arrange(
    menu.rows,
    Number.isFinite(startAngle) ? startAngle : 0,
    targetMin,
  );
  const step = targetMin + RING_GAP;
  const extent = 2 * (outer + targetMin);
  return (
    <View
      {...props}
      accessibilityRole="toolbar"
      pointerEvents="box-none"
      ref={ref}
      style={[{ height: extent, width: extent }, style]}
    >
      <View
        style={[
          styles.hub,
          {
            height: step,
            left: (extent - step) / 2,
            top: (extent - step) / 2,
            width: step,
          },
        ]}
        testID="orbital-menu-hub"
      >
        {hubLabel === undefined ? null : (
          <NativeText
            style={[
              ...typeStyle(theme, "caption", "mutedForeground"),
              styles.caption,
            ]}
          >
            {hubLabel}
          </NativeText>
        )}
      </View>
      {placed.map(({ angle, radius, row }) => (
        <OrbitalItem
          angle={angle}
          extent={extent}
          hint={label}
          key={row.key}
          menu={menu}
          radius={radius}
          row={row}
          size={targetMin}
        />
      ))}
    </View>
  );
}
OrbitalMenu.displayName = "OrbitalMenu";

export { OrbitalMenu, OrbitalMenuItem };
