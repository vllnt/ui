"use client";

import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useRef,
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
import { TextColorContext } from "../../../primitives/text-color";
import { typeStyle } from "../../../primitives/type-style";
import { useControllableState } from "../../../primitives/use-controllable-state";
import {
  type RovingGroup,
  useRovingGroup,
  useRovingItem,
} from "../../../primitives/use-roving-group";
import { useTheme } from "../../../theme/theme-provider";

/** One action of a {@link RadialMenu}. `RadialMenu` reads its props and draws the button. */
export type RadialMenuItemProps = {
  /** Stops the item from taking a press, a key or an intent. */
  readonly disabled?: boolean;
  /** Decorative glyph inside the item. Assistive technology skips it, so `label` says what the item does. A package `Icon` or `Text` takes the item's colour: red on a danger item, the destructive foreground while it waits for a second `activate`. A glyph you draw yourself keeps its own colour, so pick one that reads on both. */
  readonly icon?: ReactNode;
  /** The visible text and the accessible name. A voice command or an agent names the item by it. */
  readonly label: string;
  /** Called with `value` when a press, a key or an intent runs the item. */
  readonly onSelect?: (value: string) => void;
  /** `"danger"` makes a voice, gesture or agent `activate` come twice within 5 seconds. A press or a key runs it at once. Defaults to `"default"`. */
  readonly tone?: "danger" | "default";
  /** Names the item in `onSelect`. */
  readonly value: string;
};

/** Props for {@link RadialMenu}. */
export type RadialMenuProps = Omit<ViewProps, "children"> & {
  /** Distance from the left of the parent, in points, to the centre of the ring. Set it with `anchorY`. Without both, the ring sits at the centre of its parent. */
  readonly anchorX?: number;
  /** Distance from the top of the parent, in points, to the centre of the ring. Set it with `anchorX`. */
  readonly anchorY?: number;
  /** `RadialMenuItem` parts as direct children, placed clockwise from `startAngle`. A ninth item and later ones draw nothing, and neither does an item inside a Fragment or a wrapper. Development builds warn about both. */
  readonly children: ReactNode;
  /** Whether the menu starts open when `open` is absent. Defaults to `false`. */
  readonly defaultOpen?: boolean;
  /** Names the menu for assistive technology, such as "Quick actions". iOS ignores a label on a container, so each item reads it as its hint. */
  readonly label: string;
  /** Called with `true` or `false` for every request to open or close, controlled or not. */
  readonly onOpenChange?: (open: boolean) => void;
  /** Whether the menu shows. Set it to control the menu: the menu asks to close through `onOpenChange`. */
  readonly open?: boolean;
  readonly ref?: Ref<View>;
  /** Where the first item sits, in degrees clockwise from the top. Defaults to `0`. */
  readonly startAngle?: number;
  /** Degrees the items share, `90` to `360`. Less than `360` packs the items into an arc. Defaults to `360`. */
  readonly sweep?: number;
};

const DANGER_WINDOW = 5000;
const GAP = 8;
const LABEL_WIDTH = 96;

const ITEM_ACTIONS = [
  { name: "activate" },
  { label: "Close menu", name: "dismiss" },
  { label: "Next item", name: "increment" },
  { label: "Previous item", name: "decrement" },
  { name: "escape" },
];

const styles = StyleSheet.create({
  backdrop: { bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  caption: { textAlign: "center" },
  item: {
    alignItems: "center",
    borderWidth: 1,
    justifyContent: "center",
    position: "absolute",
  },
  label: { position: "absolute", width: LABEL_WIDTH },
  root: { position: "absolute" },
});

type Row = OccurrenceKeyed<RadialMenuItemProps>;

/**
 * An item of a {@link RadialMenu}. `RadialMenu` reads its props and draws the
 * button.
 *
 * @example
 * ```tsx
 * <RadialMenuItem label="Copy" onSelect={copy} value="copy" />
 * ```
 */
function RadialMenuItem(_props: RadialMenuItemProps): null {
  return null;
}
RadialMenuItem.displayName = "RadialMenuItem";

const isItem = (child: ReactNode): child is ReactElement<RadialMenuItemProps> =>
  isValidElement(child) && child.type === RadialMenuItem;

const warned = /* @__PURE__ */ new Set<string>();

function warn(message: string): void {
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(`[RadialMenu] ${message}`);
  }
}

function diagnose(label: string, found: readonly ReactNode[]): void {
  const items = found.filter(isItem).length;
  if (items > MAX_ITEMS_PER_RING) {
    warn(
      `"${label}" has ${items} items; the menu draws the first ${MAX_ITEMS_PER_RING}. Use a list for more.`,
    );
  }
  const hidden = found.length - items;
  if (hidden > 0) {
    const one = hidden === 1;
    warn(
      `"${label}" has ${hidden} ${one ? "child that is" : "children that are"} not a RadialMenuItem, so the menu draws ${one ? "it" : "none of them"}. Put each RadialMenuItem directly inside RadialMenu, not in a Fragment or a wrapper.`,
    );
  }
}

/**
 * Asks for a second `activate` on a danger item. The first arms the item for
 * 5 seconds; the same item again inside that window confirms.
 */
function useDangerGate(): {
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

type MenuModel = {
  readonly close: () => void;
  readonly group: RovingGroup<string>;
  readonly move: (key: string) => void;
  readonly open: boolean;
  readonly pending?: string;
  readonly rows: readonly Row[];
  readonly select: (row: Row) => void;
  readonly setFocused: (key: string) => void;
  readonly stop?: Row;
};

type MenuSource = Pick<
  RadialMenuProps,
  "children" | "defaultOpen" | "label" | "onOpenChange" | "open"
>;

/**
 * Answers the four intents with the code a key runs. `next` and `previous`
 * move focus like an arrow key, `dismiss` closes like Escape, and `activate`
 * runs the focused item or the one a `target` label names, after the danger
 * gate lets it through.
 */
function useRadialIntents(
  menu: MenuModel,
  enabled: readonly Row[],
  gate: ReturnType<typeof useDangerGate>,
): void {
  const { close, move, open, select, setFocused, stop } = menu;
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
    if (row.item.tone === "danger" && !gate.confirmed(row.key)) return;
    gate.disarm();
    select(row);
  };
  const handlers: IntentHandlers =
    enabled.length === 0
      ? { dismiss: close }
      : {
          activate: (intent) => {
            activate(intent.target);
          },
          dismiss: close,
          next: () => {
            gate.disarm();
            move("ArrowRight");
          },
          previous: () => {
            gate.disarm();
            move("ArrowLeft");
          },
        };
  useIntentTarget(handlers, {
    active: open,
    labels: enabled.map(({ item }) => item.label),
  });
}

/**
 * Holds what the menu knows: its items, its open state, the item with focus
 * and the danger item that waits for a second `activate`. It also wires the
 * intents and speaks the danger confirmation.
 */
function useRadialMenu({
  children,
  defaultOpen = false,
  label,
  onOpenChange,
  open: openProperty,
}: MenuSource): MenuModel {
  const found = Children.toArray(children);
  if (process.env.NODE_ENV !== "production") diagnose(label, found);
  const rows = keyByOccurrence(
    found
      .filter(isItem)
      .slice(0, MAX_ITEMS_PER_RING)
      .map((child) => child.props),
    (item) => item.value,
  );
  const enabled = rows.filter(({ item }) => item.disabled !== true);
  const [open, setOpen] = useControllableState(
    openProperty === undefined
      ? {
          defaultValue: defaultOpen,
          mode: "uncontrolled",
          onChange: onOpenChange,
        }
      : { mode: "controlled", onChange: onOpenChange, value: openProperty },
  );
  const group = useRovingGroup<string>();
  const [focused, setFocused] = useState<string>();
  const gate = useDangerGate();
  const stop = enabled.find(({ key }) => key === focused) ?? enabled[0];
  const order = rows.map(({ key }) => key);
  const close = (): void => {
    gate.disarm();
    setOpen(false);
  };
  const model: MenuModel = {
    close,
    group,
    move: (key) => {
      const target =
        stop === undefined
          ? undefined
          : group.move(stop.key, key, { loop: true, order });
      if (target !== undefined) setFocused(target);
    },
    open,
    pending: gate.pending,
    rows,
    select: ({ item }) => {
      item.onSelect?.(item.value);
      close();
    },
    setFocused,
    stop,
  };
  useRadialIntents(model, enabled, gate);
  const waiting = rows.find(({ key }) => key === gate.pending);
  useAnnounceOnChange(
    waiting === undefined
      ? undefined
      : `${waiting.item.label}. Activate again to confirm.`,
  );
  return model;
}

type RingItemProps = {
  readonly hint: string;
  readonly menu: MenuModel;
  readonly place: { readonly left: number; readonly top: number };
  readonly row: Row;
  readonly size: number;
};

function actionHandlers(menu: MenuModel, row: Row): Record<string, () => void> {
  return {
    activate: () => {
      menu.select(row);
    },
    decrement: () => {
      menu.move("ArrowLeft");
    },
    dismiss: menu.close,
    escape: menu.close,
    increment: () => {
      menu.move("ArrowRight");
    },
  };
}

function handleKey(menu: MenuModel, row: Row, key: string): void {
  if (key === "Escape" || key === "Tab") menu.close();
  else if (key === "Enter" || key === " ") menu.select(menu.stop ?? row);
  else menu.move(key);
}

function ItemLabel({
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

/**
 * The colour a package `Icon` or `Text` takes inside an item, as on the web
 * ring: red for a danger item at rest, the paired foreground while it waits
 * on the destructive fill, and its own tone for every other item.
 */
function glyphColor(
  theme: NativeTheme,
  tone: RadialMenuItemProps["tone"],
  waiting: boolean,
): string | undefined {
  if (waiting) return theme.colors.destructiveForeground;
  return tone === "danger" ? theme.colors.destructive : undefined;
}

function RingItem({
  hint,
  menu,
  place,
  row,
  size,
}: RingItemProps): ReactElement {
  const theme = useTheme();
  const { group, pending, setFocused } = menu;
  const { disabled, icon, label, tone } = row.item;
  const reference = useRovingItem({
    disabled: disabled === true,
    group,
    itemKey: row.key,
  });
  const actions = actionHandlers(menu, row);
  const waiting = pending === row.key;
  return (
    <InteractivePressable
      accessibilityActions={disabled === true ? undefined : ITEM_ACTIONS}
      accessibilityHint={hint}
      accessibilityLabel={label}
      accessibilityRole="menuitem"
      accessibilityState={{ disabled: disabled === true }}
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
          backgroundColor: waiting
            ? theme.colors.destructive
            : theme.colors.background,
          borderColor:
            tone === "danger" ? theme.colors.destructive : theme.colors.border,
          borderRadius: theme.radius.full,
          height: size,
          width: size,
        },
      ]}
    >
      {icon === undefined ? null : (
        <TextColorContext value={glyphColor(theme, tone, waiting)}>
          <View {...decorativeProps}>{icon}</View>
        </TextColorContext>
      )}
      <ItemLabel size={size}>{label}</ItemLabel>
    </InteractivePressable>
  );
}

type RingProps = Omit<
  RadialMenuProps,
  "children" | "defaultOpen" | "onOpenChange" | "open"
> & { readonly menu: MenuModel };

function Ring({
  anchorX,
  anchorY,
  label,
  menu,
  ref,
  startAngle = 0,
  style,
  sweep = 360,
  ...props
}: RingProps): ReactElement {
  const theme = useTheme();
  const { targetMin } = interactionTokens(theme);
  const shared = Math.min(360, Math.max(90, sweep));
  const count = menu.rows.length;
  const radius = polarRadius({ count, gap: GAP, sweep: shared, targetMin });
  const extent = 2 * (radius + targetMin);
  const angles = polarAngles({
    count,
    startAngle: Number.isFinite(startAngle) ? startAngle : 0,
    sweep: shared,
  });
  return (
    <View
      {...props}
      accessibilityRole="menu"
      pointerEvents="box-none"
      ref={ref}
      style={[
        styles.root,
        {
          height: extent,
          left: anchorX ?? "50%",
          marginLeft: -extent / 2,
          marginTop: -extent / 2,
          top: anchorY ?? "50%",
          width: extent,
        },
        style,
      ]}
    >
      {menu.rows.map((row, index) => {
        const radians = ((angles[index] ?? 0) * Math.PI) / 180;
        return (
          <RingItem
            hint={label}
            key={row.key}
            menu={menu}
            place={{
              left: extent / 2 + radius * Math.sin(radians) - targetMin / 2,
              top: extent / 2 - radius * Math.cos(radians) - targetMin / 2,
            }}
            row={row}
            size={targetMin}
          />
        );
      })}
    </View>
  );
}

/**
 * Up to eight quick actions on a ring around a point. A press, a hardware key,
 * a screen reader action, a voice command, a gesture or an agent each run the
 * same code. The ring follows the WAI-ARIA menu pattern as far as React Native
 * allows: the arrow keys, Home and End move between items and wrap, Enter and
 * Space run the focused item, Escape or Tab closes the menu, and a press
 * outside the ring closes it. A screen reader reads each item with its label
 * and offers activate, dismiss, next and previous as actions. VoiceOver's
 * two-finger scrub (the `escape` action) closes the menu.
 *
 * Inside an `IntentScope`, `next` and `previous` move focus, `activate` runs
 * the focused item or the one a `target` label names, and `dismiss` closes. An
 * item with `tone="danger"` needs two `activate` intents on it within 5
 * seconds and says so to the screen reader; a press or a key runs it at once.
 *
 * Each item is at least `targetMin` points wide (44 by default) and the radius
 * keeps neighbours 8 points apart, from `polarRadius` in
 * `@vllnt/ui-core/spatial`. React Native has no focus return, so the caller
 * moves focus back when the menu closes.
 *
 * @example
 * ```tsx
 * <RadialMenu label="Quick actions" defaultOpen>
 *   <RadialMenuItem label="Copy" onSelect={copy} value="copy" />
 *   <RadialMenuItem label="Delete" tone="danger" value="delete" />
 * </RadialMenu>
 * ```
 */
function RadialMenu({
  children,
  defaultOpen,
  label,
  onOpenChange,
  open,
  ...ring
}: RadialMenuProps): null | ReactElement {
  const menu = useRadialMenu({
    children,
    defaultOpen,
    label,
    onOpenChange,
    open,
  });
  if (!menu.open) return null;
  return (
    <>
      <InteractivePressable
        {...decorativeProps}
        accessible={false}
        filled
        onPress={() => {
          menu.close();
        }}
        style={styles.backdrop}
        testID="radial-menu-backdrop"
      />
      <Ring {...ring} label={label} menu={menu} />
    </>
  );
}
RadialMenu.displayName = "RadialMenu";

export { RadialMenu, RadialMenuItem };
