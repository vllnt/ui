"use client";

import {
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import { cx } from "./cx";
import { FOCUS_RING } from "./focus-ring";
import {
  type InputIntent,
  type IntentHandlers,
  normalizeIntentTarget,
  useIntentTarget,
} from "./intent-scope";
import { useEventCallback } from "./use-event-callback";

const DANGER_WINDOW = 5000;

/** What a waiting danger item says, to the status message and to the item's own description. */
export const RING_CONFIRM_HINT = "Activate again to confirm.";

const ITEM_TRANSFORM =
  "translate(calc(var(--r) * sin(var(--a)) - 50%), calc(var(--r) * cos(var(--a)) * -1 - 50%))";

/**
 * Moves a label from the centre of its item to outside the circle, on the
 * ray from the hub through the item: out by half the item plus 8 px, then by
 * half the label's own size in each direction the ray leans. The shift is full
 * once the ray is 30° off an axis, so a label beside or above its item meets
 * the ray at an edge or a corner and never cuts back into the circle.
 */
const LABEL_TRANSFORM =
  "translate(calc((var(--target-min, 1.5rem) / 2 + 0.5rem) * sin(var(--a)) + 50% * clamp(-1, 2 * sin(var(--a)), 1) - 50%), calc((var(--target-min, 1.5rem) / 2 + 0.5rem) * cos(var(--a)) * -1 - 50% * clamp(-1, 2 * cos(var(--a)), 1) - 50%))";

const ITEM_CLASS =
  "absolute left-0 top-0 grid size-[var(--target-min,1.5rem)] place-items-center rounded-full border bg-background text-foreground transition-colors hover:z-10 focus-visible:z-10 data-[pending]:z-10 hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50 aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground data-[pending]:bg-destructive data-[pending]:text-destructive-foreground forced-colors:aria-pressed:bg-[color:Highlight] forced-colors:aria-pressed:text-[color:HighlightText] forced-colors:data-[pending]:bg-[color:Highlight] forced-colors:data-[pending]:text-[color:HighlightText] forced-colors:data-[pending]:outline-dashed forced-colors:data-[pending]:outline-2 forced-colors:data-[pending]:outline-offset-2 forced-colors:data-[pending]:outline-[color:Highlight]";

/** Style of a ring item: `--a` is its angle and `--r` the radius of its ring. */
export type RingStyle = CSSProperties & { "--a"?: string; "--r"?: string };

/** What a ring menu has to know about an item to move to it, run it and ask twice. */
export type RingItemBase = {
  readonly disabled?: boolean;
  readonly label: string;
  readonly tone?: "danger" | "default";
};

/** An item with the key that tells it apart from the others. */
export type RingRow = { readonly item: RingItemBase; readonly key: string };

/** The button of each row, by key. */
export type RingNodes = RefObject<Map<string, HTMLButtonElement>>;

/**
 * Asks for a second `activate` on a danger item. The first arms the item for
 * 5 seconds; the same item again inside that window confirms. The timer stops
 * when the menu unmounts. Building block of `RadialMenu` and `OrbitalMenu`.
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
  const disarm = useEventCallback((): void => {
    if (waiting.current !== undefined) {
      clearTimeout(waiting.current.timer);
      waiting.current = undefined;
      setPending(undefined);
    }
  });
  useEffect(
    () => () => {
      if (waiting.current !== undefined) clearTimeout(waiting.current.timer);
    },
    [],
  );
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

/** What {@link useRingIntents} needs to answer the four intents. */
export type RingIntents = {
  /** Whether the menu answers intents now. */
  readonly active: boolean;
  readonly confirmed: (key: string) => boolean;
  readonly disarm: () => void;
  /** What `dismiss` does. Without it the menu leaves `dismiss` unhandled. */
  readonly dismiss?: () => void;
  /** The rows an item can run from. A disabled row is not one of them. */
  readonly enabled: readonly RingRow[];
  readonly nodes: RingNodes;
  /** The row that holds the tab stop. */
  readonly stop?: RingRow;
};

/**
 * Answers the four intents with the code a key runs. `next` and `previous`
 * send an arrow key to the item that holds the tab stop, so the roving focus
 * handler moves focus. `activate` focuses the item and clicks it, after the
 * danger gate lets it through. When no item can run, the menu takes `dismiss`
 * and nothing else, so the scope reports the rest as ignored.
 *
 * A handler returns nothing, so the scope reports `handled` for every intent
 * it hands to `activate`. While the menu is active that is true, because the
 * scope offers a label of an enabled item and every enabled item has its
 * button. The button can be missing while the menu closes, before the scope
 * drops this target. An `activate` that lands then runs nothing and is still
 * reported `handled`. Fixing that means letting a handler say "nothing ran",
 * which changes the public `IntentHandlers` type, so the guard stays quiet.
 *
 * @internal
 */
export function useRingIntents({
  active,
  confirmed,
  disarm,
  dismiss,
  enabled,
  nodes,
  stop,
}: RingIntents): void {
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
          activate,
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

/**
 * The words a status message says while a danger item waits for its second
 * `activate`. Empty when none waits.
 *
 * @param rows - The items of the menu.
 * @param pending - The key of the item that waits.
 * @internal
 */
export function ringConfirmation(
  rows: readonly RingRow[],
  pending?: string,
): string {
  const row = rows.find(({ key }) => key === pending);
  return row === undefined ? "" : `${row.item.label}. ${RING_CONFIRM_HINT}`;
}

const warned = /* @__PURE__ */ new Set<string>();

const warnOnce = (message: string): void => {
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(message);
  }
};

/** What {@link diagnoseChildren} needs to read the children of a ring menu. */
export type RingChildren = {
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
};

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
}: RingChildren): void {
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

/** What {@link ringItem} needs to dress a button as a ring item. */
export type RingItemLook = {
  /** Degrees clockwise from the top. */
  readonly angle: number;
  readonly className?: string;
  /** The `aria-describedby` the caller set on the button, which the hint joins while the item waits. */
  readonly describedBy?: string;
  /** The id of the hint that {@link RingFace} draws while the item waits. */
  readonly hintId: string;
  /** Whether the item waits for a second `activate`. */
  readonly pending: boolean;
  /** Merged over the placement, so a caller can set `--r` or override it. */
  readonly style?: RingStyle;
  readonly tone?: "danger" | "default";
};

/**
 * The props that place a button on a ring and dress it: the class, the
 * placement from `--a` and `--r`, the `data-pending` and `data-tone` marks,
 * and, while the item waits, an `aria-describedby` that adds the hint to the
 * caller's own. Spread them on the item's `<button>`.
 *
 * @internal
 */
export function ringItem({
  angle,
  className,
  describedBy,
  hintId,
  pending,
  style,
  tone,
}: RingItemLook): {
  readonly "aria-describedby"?: string;
  readonly className: string;
  readonly "data-pending"?: string;
  readonly "data-tone"?: "danger" | "default";
  readonly style: RingStyle;
} {
  return {
    ...(pending
      ? {
          "aria-describedby": [describedBy, hintId].filter(Boolean).join(" "),
        }
      : {}),
    className: cx(
      ITEM_CLASS,
      FOCUS_RING,
      tone === "danger" ? "border-destructive" : "border-border",
      className,
    ),
    ...(pending ? { "data-pending": "" } : {}),
    ...(tone === undefined ? {} : { "data-tone": tone }),
    style: { "--a": `${angle}deg`, transform: ITEM_TRANSFORM, ...style },
  };
}

/**
 * What a ring item shows: its decorative glyph, its visible label and, while
 * the item waits, a hidden hint. The label is the item's accessible name
 * (WCAG 2.5.3) and the hint is its description, so assistive technology skips
 * the glyph and reads the hint after the name.
 *
 * @internal
 */
export function RingFace({
  hintId,
  icon,
  label,
  pending,
  tone,
}: {
  readonly hintId: string;
  readonly icon?: ReactNode;
  readonly label: string;
  readonly pending: boolean;
  readonly tone?: "danger" | "default";
}): ReactElement {
  return (
    <>
      {icon === undefined ? null : (
        <span
          aria-hidden
          className={cx(
            "flex items-center justify-center [&_svg]:size-4",
            tone === "danger" && !pending && "text-destructive",
          )}
        >
          {icon}
        </span>
      )}
      <span
        className="pointer-events-none absolute left-1/2 top-1/2 whitespace-nowrap text-xs text-foreground"
        style={{ transform: LABEL_TRANSFORM }}
      >
        {label}
      </span>
      {pending ? (
        <span hidden id={hintId}>
          {RING_CONFIRM_HINT}
        </span>
      ) : null}
    </>
  );
}
