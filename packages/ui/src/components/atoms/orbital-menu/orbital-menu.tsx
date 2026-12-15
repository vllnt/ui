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
  useId,
  useRef,
  useState,
} from "react";

import { cx } from "../../../lib/cx";
import { named } from "../../../lib/named";
import { keyByOccurrence } from "../../../lib/occurrence-keys";
import {
  ringConfirmation,
  RingFace,
  ringItem,
  type RingNodes,
  useDangerGate,
  useRingIntents,
} from "../../../lib/ring-menu";
import { moveRovingFocus } from "../../../lib/roving-focus";

/**
 * One action of an {@link OrbitalMenu}. `OrbitalMenu` reads its props and draws
 * the button.
 *
 * @public
 */
export type OrbitalMenuItemProps = {
  /** Decorative glyph inside the item. Assistive technology skips it, so `label` says what the item does. */
  readonly icon?: ReactNode;
  /** The visible text and the accessible name (WCAG 2.5.3). A voice command or an agent names the item by it. */
  readonly label: string;
  /** Called with `value` when a tap, a key or an intent runs the item. */
  readonly onSelect?: (value: string) => void;
  /** Makes the item a toggle: `true` or `false` sets `aria-pressed`. Leave it out for an item that is not a toggle. */
  readonly pressed?: boolean;
  /** `"danger"` makes a voice, gesture or agent `activate` come twice within 5 seconds. A tap or a key runs it at once. Defaults to `"default"`. */
  readonly tone?: "danger" | "default";
  /** Names the item in `onSelect`. */
  readonly value: string;
} & Omit<ComponentPropsWithoutRef<"button">, "children" | "onSelect" | "value">;

/**
 * Props for {@link OrbitalMenu}.
 *
 * @public
 */
export type OrbitalMenuProps = {
  /** `OrbitalMenuItem` parts as direct children, placed clockwise from `startAngle`, eight to a ring. A child inside a Fragment or a wrapper draws nothing. Development builds warn about it. */
  readonly children: ReactNode;
  /** Short text at the centre, such as the name of the tool in use. Leave it out for an empty centre. */
  readonly hubLabel?: string;
  /** Names the toolbar for assistive technology, such as "Canvas tools". */
  readonly label: string;
  /** Called on Escape and on a `dismiss` intent. The menu stays on screen: the app decides what dismissing means. Without it, both do nothing. */
  readonly onDismiss?: () => void;
  /** Where the first item of each ring sits, in degrees clockwise from the top. Defaults to `0`. */
  readonly startAngle?: number;
} & Omit<ComponentPropsWithoutRef<"div">, "children">;

const RING_SIZE = 8;

type PlacementStyle = CSSProperties & { "--x"?: string };

type Row = { readonly item: OrbitalMenuItemProps; readonly key: string };

type Placed = {
  readonly angle: number;
  readonly reach: Reach;
  readonly row: Row;
};

/**
 * An item of an {@link OrbitalMenu}. `OrbitalMenu` reads its props and draws
 * the button.
 *
 * @example
 * ```tsx
 * <OrbitalMenuItem label="Copy" onSelect={copy} value="copy" />
 * ```
 *
 * @public
 */
export const OrbitalMenuItem = /* @__PURE__ */ named(
  "OrbitalMenuItem",
  (_props: OrbitalMenuItemProps): null => null,
);

const isItem = (
  child: ReactNode,
): child is ReactElement<OrbitalMenuItemProps> =>
  isValidElement(child) && child.type === OrbitalMenuItem;

const warned = /* @__PURE__ */ new Set<string>();

const diagnose = (label: string, found: readonly ReactNode[]): void => {
  const hidden = found.filter((child) => !isItem(child)).length;
  if (hidden === 0) return;
  const one = hidden === 1;
  const message = `[OrbitalMenu] "${label}" has ${hidden} ${one ? "child that is" : "children that are"} not an OrbitalMenuItem, so the menu draws ${one ? "it" : "none of them"}. Put each OrbitalMenuItem directly inside OrbitalMenu, not in a Fragment or a wrapper.`;
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(message);
  }
};

const round = (value: number): number => Math.round(value * 10_000) / 10_000;

/**
 * The radius of a ring in steps, where one step is `--target-min + 8px`: the
 * larger of what keeps neighbours one step apart and one step beyond the ring
 * inside. The first is `polarRadius` from `@vllnt/ui-core/spatial` with a gap
 * of 8, and a test compares the two. The hub counts as a ring of radius 0.
 */
const ringRadius = (count: number, inner: number): number =>
  Math.max(inner + 1, count < 2 ? 0 : 1 / (2 * Math.sin(Math.PI / count)));

/**
 * The room, in rem, that each ring past the first adds for the labels of the
 * ring inside it. It clears labels up to 56 px wide, about seven characters at
 * `text-xs`, for one to sixteen items in every input mode.
 */
const BAND = 3;

/** The reach of a ring from the hub: `steps` of `--x`, plus `bands` of {@link BAND} rem. */
type Reach = { readonly bands: number; readonly steps: number };

const lengthOf = (steps: number, bands: number): string =>
  bands === 0
    ? `calc(var(--x) * ${round(steps)})`
    : `calc(var(--x) * ${round(steps)} + ${bands * BAND}rem)`;

/**
 * The angle of an item. The first ring spreads its items evenly. Each ring
 * past it sits on the eight slots of a full ring, half a slot on from the ring
 * inside, so its items fall between the rays that carry the labels of the
 * ring inside, and a ring of fewer than eight takes every slot it can reach.
 */
const angleOf = ({
  count,
  index,
  ring,
  startAngle,
}: {
  readonly count: number;
  readonly index: number;
  readonly ring: number;
  readonly startAngle: number;
}): number =>
  ring === 0
    ? startAngle + (index * 360) / count
    : startAngle +
      (ring % 2) * (180 / RING_SIZE) +
      Math.floor((index * RING_SIZE) / count) * (360 / RING_SIZE);

type Layout = { readonly outer: Reach; readonly placed: readonly Placed[] };

/** Splits the rows into rings of eight and gives each item its angle and the reach of its ring. */
const arrange = (rows: readonly Row[], startAngle: number): Layout =>
  Array.from({ length: Math.ceil(rows.length / RING_SIZE) }, (_, ring) =>
    rows.slice(ring * RING_SIZE, (ring + 1) * RING_SIZE),
  ).reduce<Layout>(
    ({ outer, placed }, ring, at) => {
      const reach: Reach = {
        bands: at === 0 ? 0 : outer.bands + 1,
        steps: round(ringRadius(ring.length, outer.steps)),
      };
      return {
        outer: reach,
        placed: [
          ...placed,
          ...ring.map((row, index) => ({
            angle: angleOf({
              count: ring.length,
              index,
              ring: at,
              startAngle,
            }),
            reach,
            row,
          })),
        ],
      };
    },
    { outer: { bands: 0, steps: 0 }, placed: [] },
  );

/**
 * Escape asks the app to dismiss the toolbar, and nothing else answers it: the
 * key does not close a dialog around the toolbar. Without `onDismiss` Escape
 * passes on untouched. Every other key goes to the roving focus handler.
 */
function onBarKey(
  event: ReactKeyboardEvent<HTMLElement>,
  onDismiss: (() => void) | undefined,
): void {
  if (event.defaultPrevented) return;
  if (event.key === "Escape") {
    if (onDismiss === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    onDismiss();
    return;
  }
  moveRovingFocus(event, "button", { loop: true, orientation: "both" });
}

type OrbitalItemProps = {
  readonly angle: number;
  readonly disarm: () => void;
  readonly nodes: RingNodes;
  readonly onFocused: (key: string) => void;
  readonly pending: boolean;
  readonly reach: Reach;
  readonly row: Row;
  readonly stop: boolean;
};

function OrbitalItem({
  angle,
  disarm,
  nodes,
  onFocused,
  pending,
  reach,
  row: {
    item: {
      className,
      icon,
      label,
      onClick,
      onFocus,
      onSelect,
      pressed,
      style,
      tone,
      value,
      ...button
    },
    key,
  },
  stop,
}: OrbitalItemProps): ReactElement {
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
        style: { "--r": lengthOf(reach.steps, reach.bands), ...style },
        tone,
      })}
      aria-pressed={pressed}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        disarm();
        onSelect?.(value);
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

type MenuModel = {
  readonly disarm: () => void;
  readonly nodes: RingNodes;
  readonly pending?: string;
  readonly rows: readonly Row[];
  readonly setFocused: (key: string) => void;
  readonly stop?: Row;
};

/**
 * Holds what the toolbar knows: its items, the item with the tab stop and the
 * danger item that waits for a second `activate`. It also wires the intents.
 */
function useOrbitalMenu(
  children: ReactNode,
  label: string,
  onDismiss: (() => void) | undefined,
): MenuModel {
  const found = Children.toArray(children);
  if (process.env.NODE_ENV !== "production") diagnose(label, found);
  const rows: readonly Row[] = keyByOccurrence(
    found.filter(isItem).map((child) => child.props),
    (item) => item.value,
  );
  const enabled = rows.filter(({ item }) => item.disabled !== true);
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const [focused, setFocused] = useState<string>();
  const { confirmed, disarm, pending } = useDangerGate();
  const stop = enabled.find(({ key }) => key === focused) ?? enabled[0];
  useRingIntents({
    active: true,
    confirmed,
    disarm,
    dismiss: onDismiss,
    enabled,
    nodes,
    stop,
  });
  return { disarm, nodes, pending, rows, setFocused, stop };
}

/**
 * Up to eight actions per ring around a hub, always on screen, with more
 * rings as the list grows. The toolbar follows WAI-ARIA with one tab stop: the
 * arrow keys, Home and End move between items and wrap, across rings in list
 * order; Enter and Space run the focused item; Tab leaves. Each item's visible
 * text is its accessible name, and `pressed` makes an item a toggle.
 *
 * Inside an `IntentScope`, the same four actions answer a voice command, a
 * gesture or an agent: `next` and `previous` move focus, `activate` runs the
 * focused item or the one a `target` label names, and `dismiss` calls
 * `onDismiss`, as Escape does. An item with `tone="danger"` needs two
 * `activate` intents on it within 5 seconds and says so in a status message;
 * a tap or a key runs it at once.
 *
 * The rings grow with the input mode: each item is `--target-min` wide (24, 44
 * or 60 px) and the radius keeps neighbours 8 px apart. Each ring past the
 * first turns half a slot from the ring inside and sits a 48 px band beyond it,
 * so the labels of the ring inside stay clear for one to sixteen items. That
 * holds for labels up to 56 px wide, about seven characters: keep labels short.
 * Escape with an `onDismiss` stops at the toolbar, so a dialog around it stays
 * open.
 *
 * @example
 * ```tsx
 * <OrbitalMenu hubLabel="Tools" label="Canvas tools" onDismiss={hideTools}>
 *   <OrbitalMenuItem label="Select" onSelect={pick} pressed value="select" />
 *   <OrbitalMenuItem label="Pen" onSelect={pick} pressed={false} value="pen" />
 *   <OrbitalMenuItem label="Delete" tone="danger" value="delete" />
 * </OrbitalMenu>
 * ```
 *
 * @public
 */
export const OrbitalMenu = /* @__PURE__ */ named(
  "OrbitalMenu",
  ({
    children,
    className,
    hubLabel,
    label,
    onDismiss,
    onKeyDown,
    ref,
    startAngle = 0,
    style,
    ...rest
  }: OrbitalMenuProps & { ref?: Ref<HTMLDivElement> }): ReactElement => {
    const { disarm, nodes, pending, rows, setFocused, stop } = useOrbitalMenu(
      children,
      label,
      onDismiss,
    );
    const { outer, placed } = arrange(rows, startAngle);
    const bar: PlacementStyle = {
      "--x": "calc(var(--target-min, 1.5rem) + 8px)",
      height: lengthOf(2 * outer.steps + 1, 2 * outer.bands),
      width: lengthOf(2 * outer.steps + 1, 2 * outer.bands),
      ...style,
    };
    return (
      <div
        {...rest}
        aria-label={label}
        className={cx("relative shrink-0", className)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          onBarKey(event, onDismiss);
        }}
        ref={ref}
        role="toolbar"
        style={bar}
      >
        <div className="absolute left-1/2 top-1/2 size-0">
          <span
            className="absolute left-0 top-0 grid size-[var(--x)] -translate-x-1/2 -translate-y-1/2 place-items-center text-center text-xs text-muted-foreground"
            data-hub=""
          >
            {hubLabel}
          </span>
          {placed.map(({ angle, reach, row }) => (
            <OrbitalItem
              angle={angle}
              disarm={disarm}
              key={row.key}
              nodes={nodes}
              onFocused={setFocused}
              pending={pending === row.key}
              reach={reach}
              row={row}
              stop={stop?.key === row.key}
            />
          ))}
        </div>
        <span className="sr-only" role="status">
          {ringConfirmation(rows, pending)}
        </span>
      </div>
    );
  },
);
