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
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { clamp } from "../../../lib/clamp";
import { cx } from "../../../lib/cx";
import { named } from "../../../lib/named";
import { keyByOccurrence } from "../../../lib/occurrence-keys";
import {
  diagnoseChildren,
  ringConfirmation,
  RingFace,
  ringItem,
  type RingNodes,
  useDangerGate,
  useRingIntents,
} from "../../../lib/ring-menu";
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

type Row = { readonly item: RadialMenuItemProps; readonly key: string };

type PlacedStyle = CSSProperties & { "--r": string };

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

/**
 * The radius that keeps neighbours `--target-min + 8px` apart, in CSS, so it
 * follows `data-input` with no script. It matches `polarRadius` from
 * `@vllnt/ui-core/spatial` with a gap of 8, and a test compares the two.
 */
const radius = (count: number, sweep: number): string =>
  count < 2
    ? "0px"
    : `calc((var(--target-min, 1.5rem) + 8px) / (2 * sin(${sweep / count / 2}deg)))`;

/** Moves focus into the menu when it opens and gives it back to the previous element when it closes. */
function useFocusReturn({
  disarm,
  nodes,
  open,
  stop,
}: {
  readonly disarm: () => void;
  readonly nodes: RingNodes;
  readonly open: boolean;
  readonly stop?: Row;
}): void {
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
function useOutsidePress(
  open: boolean,
  nodes: RingNodes,
  close: () => void,
): void {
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
  readonly nodes: RingNodes;
  readonly onFocused: (key: string) => void;
  readonly pending: boolean;
  readonly row: Row;
  readonly stop: boolean;
};

function RingItem({
  angle,
  close,
  nodes,
  onFocused,
  pending,
  row: {
    item: {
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
  return (
    <button
      {...button}
      {...ringItem({
        angle,
        className,
        describedBy: button["aria-describedby"],
        hintId,
        pending,
        style,
        tone,
      })}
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
      tabIndex={stop ? 0 : -1}
      type="button"
    >
      <RingFace
        hintId={hintId}
        icon={icon}
        label={label}
        pending={pending}
        tone={tone}
      />
    </button>
  );
}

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
  readonly nodes: RingNodes;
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
  if (process.env.NODE_ENV !== "production") {
    diagnoseChildren({
      component: "RadialMenu",
      found,
      isItem,
      label,
      max: MAX_ITEMS,
    });
  }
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
  useRingIntents({
    active: open,
    confirmed,
    disarm,
    dismiss: close,
    enabled,
    nodes,
    stop,
  });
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
    const placed: PlacedStyle = {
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
          {ringConfirmation(rows, pending)}
        </span>
      </>
    );
  },
);
