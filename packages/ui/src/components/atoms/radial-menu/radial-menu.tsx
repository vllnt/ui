"use client";

import {
  Children,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  isValidElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { clamp } from "../../../lib/clamp";
import { cx } from "../../../lib/cx";
import { FOCUS_RING } from "../../../lib/focus-ring";
import {
  type InputIntent,
  type IntentHandlers,
  normalizeIntentTarget,
  useIntentTarget,
} from "../../../lib/intent-scope";
import { named } from "../../../lib/named";
import { keyByOccurrence } from "../../../lib/occurrence-keys";
import { moveRovingFocus } from "../../../lib/roving-focus";
import { useControllableState } from "../../../lib/use-controllable-state";
import { useEscapeKey } from "../../../lib/use-escape-key";
import { useEventCallback } from "../../../lib/use-event-callback";
import { useReturnFocus } from "../../../lib/use-return-focus";

/**
 * One action of a {@link RadialMenu}. `RadialMenu` reads its props and draws
 * the button.
 *
 * @public
 */
export type RadialMenuItemProps = {
  /** Decorative glyph inside the item. Assistive technology skips it, so `label` says what the item does. */
  readonly icon?: ReactNode;
  /** The visible text and the accessible name (WCAG 2.5.3). A voice command or an agent names the item by it. */
  readonly label: string;
  /** Called with `value` when a tap, a key or an intent runs the item. */
  readonly onSelect?: (value: string) => void;
  /** `"danger"` makes a voice, gesture or agent `activate` come twice within 5 seconds. A tap or a key runs it at once. Defaults to `"default"`. */
  readonly tone?: "danger" | "default";
  /** Names the item in `onSelect`. */
  readonly value: string;
} & Omit<ComponentPropsWithoutRef<"button">, "children" | "onSelect" | "value">;

/**
 * Props for {@link RadialMenu}.
 *
 * @public
 */
export type RadialMenuProps = {
  /** Distance from the left of the viewport, in px, to the centre of the ring. Set it with `anchorY`. Without both, the ring sits at the centre of its positioned parent. */
  readonly anchorX?: number;
  /** Distance from the top of the viewport, in px, to the centre of the ring. Set it with `anchorX`. */
  readonly anchorY?: number;
  /** `RadialMenuItem` parts as direct children, placed clockwise from `startAngle`. A ninth item and later ones draw nothing, and neither does an item inside a Fragment or a wrapper. Development builds warn about both. */
  readonly children: ReactNode;
  /** Whether the menu starts open when `open` is absent. Defaults to `false`. */
  readonly defaultOpen?: boolean;
  /** Names the menu for assistive technology, such as "Quick actions". */
  readonly label: string;
  /** Called with `true` or `false` for every request to open or close, controlled or not. */
  readonly onOpenChange?: (open: boolean) => void;
  /** Whether the menu shows. Set it to control the menu: the menu asks to close through `onOpenChange`. */
  readonly open?: boolean;
  /** Where the first item sits, in degrees clockwise from the top. Defaults to `0`. */
  readonly startAngle?: number;
  /** Degrees the items share, `90` to `360`. Less than `360` packs the items into an arc. Defaults to `360`. */
  readonly sweep?: number;
} & Omit<ComponentPropsWithoutRef<"div">, "children">;

const MAX_ITEMS = 8;
const DANGER_WINDOW = 5000;

const ITEM_TRANSFORM =
  "translate(calc(var(--r) * sin(var(--a)) - 50%), calc(var(--r) * cos(var(--a)) * -1 - 50%))";

const ITEM_CLASS =
  "absolute left-0 top-0 grid size-[var(--target-min,1.5rem)] place-items-center rounded-full border bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50 data-[pending]:bg-destructive data-[pending]:text-destructive-foreground forced-colors:data-[pending]:bg-[color:Highlight] forced-colors:data-[pending]:text-[color:HighlightText] forced-colors:data-[pending]:outline-dashed forced-colors:data-[pending]:outline-2 forced-colors:data-[pending]:outline-offset-2 forced-colors:data-[pending]:outline-[color:Highlight]";

const CONFIRM_HINT = "Activate again to confirm.";

type RingStyle = CSSProperties & { "--a"?: string; "--r"?: string };

type Row = { readonly item: RadialMenuItemProps; readonly key: string };

type Nodes = RefObject<Map<string, HTMLButtonElement>>;

/**
 * An item of a {@link RadialMenu}. `RadialMenu` reads its props and draws the
 * button.
 *
 * @example
 * ```tsx
 * <RadialMenuItem label="Copy" onSelect={copy} value="copy" />
 * ```
 *
 * @public
 */
export const RadialMenuItem = /* @__PURE__ */ named(
  "RadialMenuItem",
  (_props: RadialMenuItemProps): null => null,
);

const isItem = (child: ReactNode): child is ReactElement<RadialMenuItemProps> =>
  isValidElement(child) && child.type === RadialMenuItem;

const warned = /* @__PURE__ */ new Set<string>();

const warn = (message: string): void => {
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(`[RadialMenu] ${message}`);
  }
};

const diagnose = (label: string, found: readonly ReactNode[]): void => {
  const items = found.filter((child) => isItem(child)).length;
  if (items > MAX_ITEMS) {
    warn(
      `"${label}" has ${items} items; the menu draws the first ${MAX_ITEMS}. Use a list for more.`,
    );
  }
  const hidden = found.length - items;
  if (hidden > 0) {
    const one = hidden === 1;
    warn(
      `"${label}" has ${hidden} ${one ? "child that is" : "children that are"} not a RadialMenuItem, so the menu draws ${one ? "it" : "none of them"}. Put each RadialMenuItem directly inside RadialMenu, not in a Fragment or a wrapper.`,
    );
  }
};

/**
 * The radius that keeps neighbours `--target-min + 8px` apart, in CSS, so it
 * follows `data-input` with no script. It matches `polarRadius` from
 * `@vllnt/ui-core/spatial` with a gap of 8, and a test compares the two.
 */
const radius = (count: number, sweep: number): string =>
  count < 2
    ? "0px"
    : `calc((var(--target-min, 1.5rem) + 8px) / (2 * sin(${sweep / count / 2}deg)))`;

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
  const disarm = useEventCallback((): void => {
    if (waiting.current !== undefined) {
      clearTimeout(waiting.current.timer);
      waiting.current = undefined;
      setPending(undefined);
    }
  });
  const confirmed = useEventCallback((key: string): boolean => {
    const again = waiting.current?.key === key;
    disarm();
    if (!again) {
      waiting.current = { key, timer: setTimeout(disarm, DANGER_WINDOW) };
      setPending(key);
    }
    return again;
  });
  return { confirmed, disarm, pending };
}

type IntentWiring = {
  readonly close: () => void;
  readonly confirmed: (key: string) => boolean;
  readonly disarm: () => void;
  readonly enabled: readonly Row[];
  readonly nodes: Nodes;
  readonly open: boolean;
  readonly stop?: Row;
};

/**
 * Answers the four intents with the code a key runs. `next` and `previous`
 * send an arrow key to the item that holds the tab stop, so the roving focus
 * handler moves focus. `dismiss` is the Escape action. `activate` focuses the
 * item and clicks it, after the danger gate lets it through. When no item can
 * run, the menu takes `dismiss` and nothing else, so the scope reports the
 * rest as ignored.
 *
 * A handler returns nothing, so the scope reports `handled` for every intent
 * it hands to `activate`. While the menu is open that is true, because the
 * scope offers a label of an enabled item and every enabled item has its
 * button. The button can be missing while the menu closes, before the scope
 * drops this target. An `activate` that lands then runs nothing and is still
 * reported `handled`. Fixing that means letting a handler say "nothing ran",
 * which changes the public `IntentHandlers` type, so the guard stays quiet.
 */
function useRadialIntents({
  close,
  confirmed,
  disarm,
  enabled,
  nodes,
  open,
  stop,
}: IntentWiring): void {
  const step = (key: string): void => {
    disarm();
    nodes.current
      .get(stop?.key ?? "")
      ?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key }),
      );
  };
  const activate = ({ target }: InputIntent): void => {
    const wanted =
      target === undefined ? undefined : normalizeIntentTarget(target);
    const row =
      wanted === undefined
        ? stop
        : enabled.find(
            ({ item }) => normalizeIntentTarget(item.label) === wanted,
          );
    const node = nodes.current.get(row?.key ?? "");
    if (row === undefined || node === undefined) return;
    node.focus();
    if (row.item.tone === "danger" && !confirmed(row.key)) return;
    disarm();
    node.click();
  };
  const handlers: IntentHandlers =
    enabled.length === 0
      ? { dismiss: close }
      : {
          activate,
          dismiss: close,
          next: () => {
            step("ArrowRight");
          },
          previous: () => {
            step("ArrowLeft");
          },
        };
  useIntentTarget(handlers, {
    active: open,
    labels: enabled.map(({ item }) => item.label),
  });
}

/** Moves focus into the menu when it opens and gives it back to the previous element when it closes. */
function useFocusReturn({
  disarm,
  nodes,
  open,
  stop,
}: Pick<IntentWiring, "disarm" | "nodes" | "open" | "stop">): void {
  const returnFocus = useReturnFocus();
  const enter = useEventCallback((): void => {
    returnFocus.onOpenAutoFocus(new Event("focus"));
    nodes.current.get(stop?.key ?? "")?.focus();
  });
  const leave = useEventCallback((): void => {
    disarm();
    returnFocus.onCloseAutoFocus(new Event("blur", { cancelable: true }));
  });
  useEffect(() => {
    if (!open) return;
    enter();
    return leave;
  }, [enter, leave, open]);
}

/** Closes the menu on a press anywhere outside its items. */
function useOutsidePress(open: boolean, nodes: Nodes, close: () => void): void {
  useEffect(() => {
    if (!open) return;
    const outside = ({ target }: Event): void => {
      if (
        target instanceof Node &&
        ![...nodes.current.values()].some((node) => node.contains(target))
      ) {
        close();
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
    };
  }, [close, nodes, open]);
}

type RingItemProps = {
  readonly angle: number;
  readonly close: () => void;
  readonly nodes: Nodes;
  readonly onFocused: (key: string) => void;
  readonly pending: boolean;
  readonly row: Row;
  readonly stop: boolean;
};

function Glyph({
  danger,
  icon,
}: {
  readonly danger: boolean;
  readonly icon: ReactNode;
}): null | ReactElement {
  return icon === undefined ? null : (
    <span
      aria-hidden
      className={cx(
        "flex items-center justify-center [&_svg]:size-4",
        danger && "text-destructive",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * The visible label, and the hint that describes an armed danger item. The
 * hint stays hidden, so it reaches the item's description and never its name.
 */
function ItemText({
  hintId,
  label,
  pending,
}: {
  readonly hintId: string;
  readonly label: string;
  readonly pending: boolean;
}): ReactElement {
  return (
    <>
      <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap text-xs text-foreground">
        {label}
      </span>
      {pending ? (
        <span hidden id={hintId}>
          {CONFIRM_HINT}
        </span>
      ) : null}
    </>
  );
}

function RingItem({
  angle,
  close,
  nodes,
  onFocused,
  pending,
  row: {
    item: {
      "aria-describedby": describedBy,
      className,
      icon,
      label,
      onClick,
      onFocus,
      onSelect,
      style,
      tone,
      value,
      ...button
    },
    key,
  },
  stop,
}: RingItemProps): ReactElement {
  const hintId = useId();
  const placed: RingStyle = {
    "--a": `${angle}deg`,
    transform: ITEM_TRANSFORM,
    ...style,
  };
  return (
    <button
      {...button}
      aria-describedby={
        pending ? [describedBy, hintId].filter(Boolean).join(" ") : describedBy
      }
      className={cx(
        ITEM_CLASS,
        FOCUS_RING,
        tone === "danger" ? "border-destructive" : "border-border",
        className,
      )}
      data-pending={pending ? "" : undefined}
      data-tone={tone}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        onSelect?.(value);
        close();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        onFocused(key);
      }}
      ref={(node) => {
        if (node !== null) nodes.current.set(key, node);
        return () => {
          nodes.current.delete(key);
        };
      }}
      role="menuitem"
      style={placed}
      tabIndex={stop ? 0 : -1}
      type="button"
    >
      <Glyph danger={tone === "danger" && !pending} icon={icon} />
      <ItemText hintId={hintId} label={label} pending={pending} />
    </button>
  );
}

const confirmation = (rows: readonly Row[], pending?: string): string => {
  const row = rows.find(({ key }) => key === pending);
  return row === undefined ? "" : `${row.item.label}. ${CONFIRM_HINT}`;
};

/** Tab closes the menu. Every other key goes to the roving focus handler. */
function onMenuKey(
  event: ReactKeyboardEvent<HTMLElement>,
  close: () => void,
): void {
  if (event.key === "Tab") {
    event.preventDefault();
    close();
    return;
  }
  moveRovingFocus(event, '[role="menuitem"]', {
    loop: true,
    orientation: "both",
  });
}

type MenuModel = {
  readonly close: () => void;
  readonly nodes: Nodes;
  readonly open: boolean;
  readonly pending?: string;
  readonly rows: readonly Row[];
  readonly setFocused: (key: string) => void;
  readonly stop?: Row;
};

type MenuSource = Pick<
  RadialMenuProps,
  "children" | "defaultOpen" | "label" | "onOpenChange" | "open"
>;

/**
 * Holds what the menu knows: its items, its open state, the item with the tab
 * stop and the danger item that waits for a second `activate`. It also wires
 * the intents, Escape, focus return and the outside press.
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
  const rows: readonly Row[] = keyByOccurrence(
    found
      .filter(isItem)
      .slice(0, MAX_ITEMS)
      .map((child) => child.props),
    (item) => item.value,
  );
  const enabled = rows.filter(({ item }) => item.disabled !== true);
  const [open, setOpen] = useControllableState({
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    value: openProperty,
  });
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const [focused, setFocused] = useState<string>();
  const { confirmed, disarm, pending } = useDangerGate();
  const stop = enabled.find(({ key }) => key === focused) ?? enabled[0];
  const close = useEventCallback((): void => {
    disarm();
    setOpen(false);
  });
  useRadialIntents({ close, confirmed, disarm, enabled, nodes, open, stop });
  useEscapeKey(close, { enabled: open });
  useFocusReturn({ disarm, nodes, open, stop });
  useOutsidePress(open, nodes, close);
  return { close, nodes, open, pending, rows, setFocused, stop };
}

/**
 * Up to eight quick actions on a ring around a point. It follows the WAI-ARIA
 * menu pattern: the arrow keys, Home and End move between items and wrap,
 * Enter and Space run the focused item, Escape or Tab closes the menu, and
 * focus returns to the element that held it before the menu opened. Each
 * item's visible text is its accessible name.
 *
 * Inside an `IntentScope`, the same four actions answer a voice command, a
 * gesture or an agent: `next` and `previous` move focus, `activate` runs the
 * focused item or the one a `target` label names, and `dismiss` closes. Each
 * intent runs the code a key runs. An item with `tone="danger"` needs two
 * `activate` intents on it within 5 seconds and says so in a status message;
 * a tap or a key runs it at once.
 *
 * The ring grows with the input mode: each item is `--target-min` wide (24, 44
 * or 60 px) and the radius keeps neighbours 8 px apart.
 *
 * @example
 * ```tsx
 * <RadialMenu label="Quick actions" defaultOpen>
 *   <RadialMenuItem label="Copy" onSelect={copy} value="copy" />
 *   <RadialMenuItem label="Delete" tone="danger" value="delete" />
 * </RadialMenu>
 * ```
 *
 * @public
 */
export const RadialMenu = /* @__PURE__ */ named(
  "RadialMenu",
  ({
    anchorX,
    anchorY,
    children,
    className,
    defaultOpen,
    label,
    onKeyDown,
    onOpenChange,
    open: openProperty,
    ref,
    startAngle = 0,
    style,
    sweep = 360,
    ...rest
  }: RadialMenuProps & { ref?: Ref<HTMLDivElement> }): null | ReactElement => {
    const { close, nodes, open, pending, rows, setFocused, stop } =
      useRadialMenu({
        children,
        defaultOpen,
        label,
        onOpenChange,
        open: openProperty,
      });
    if (!open) return null;
    const shared = clamp(sweep, 90, 360);
    const anchored = anchorX !== undefined && anchorY !== undefined;
    const placed: RingStyle = {
      "--r": radius(rows.length, shared),
      ...(anchored ? { left: anchorX, top: anchorY } : {}),
      ...style,
    };
    return (
      <>
        <div
          {...rest}
          aria-label={label}
          className={cx(
            "z-50 size-0 animate-in fade-in-0 zoom-in-95 motion-reduce:animate-none",
            anchored ? "fixed" : "absolute left-1/2 top-1/2",
            className,
          )}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            onMenuKey(event, close);
          }}
          ref={ref}
          role="menu"
          style={placed}
          tabIndex={-1}
        >
          {rows.map((row, index) => (
            <RingItem
              angle={startAngle + (index * shared) / rows.length}
              close={close}
              key={row.key}
              nodes={nodes}
              onFocused={setFocused}
              pending={pending === row.key}
              row={row}
              stop={stop?.key === row.key}
            />
          ))}
        </div>
        <span className="sr-only" role="status">
          {confirmation(rows, pending)}
        </span>
      </>
    );
  },
);
